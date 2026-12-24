package drill;

import com.sun.source.util.JavacTask;
import java.io.ByteArrayOutputStream;
import java.io.OutputStream;
import java.lang.reflect.InvocationTargetException;
import java.lang.reflect.Method;
import java.lang.reflect.Proxy;
import java.net.URI;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import javax.tools.Diagnostic;
import javax.tools.DiagnosticListener;
import javax.tools.FileObject;
import javax.tools.ForwardingJavaFileManager;
import javax.tools.JavaCompiler;
import javax.tools.JavaFileManager;
import javax.tools.JavaFileObject;
import javax.tools.SimpleJavaFileObject;
import javax.tools.ToolProvider;

/**
 * javac, in memory, reusing one compiler for every exercise. A new compiler each time is slower
 * and breaks CheerpJ after about 70 (its JIT fails), so this uses javac's internal
 * JavacTaskPool, which jshell also relies on.
 */
final class Compiler {
  static final class Source extends SimpleJavaFileObject {
    final String className;
    private final String code;

    Source(String className, String code) {
      super(URI.create("mem:///" + className + ".java"), Kind.SOURCE);
      this.className = className;
      this.code = code;
    }

    @Override
    public CharSequence getCharContent(boolean ignoreEncodingErrors) {
      return code;
    }
  }

  private static final class ClassFile extends SimpleJavaFileObject {
    final ByteArrayOutputStream bytes = new ByteArrayOutputStream();

    ClassFile(String className) {
      super(URI.create("mem:///" + className + ".class"), Kind.CLASS);
    }

    @Override
    public OutputStream openOutputStream() {
      return bytes;
    }
  }

  /**
   * One instance for life: a pooled compiler keeps the first file manager it sees, so a new one
   * per exercise would never receive any classes.
   */
  private static final class Files extends ForwardingJavaFileManager<JavaFileManager> {
    Map<String, ClassFile> classes = new HashMap<>();

    Files(JavaFileManager standard) {
      super(standard);
    }

    @Override
    public JavaFileObject getJavaFileForOutput(
        Location location, String name, JavaFileObject.Kind kind, FileObject sibling) {
      ClassFile file = new ClassFile(name);
      classes.put(name, file);
      return file;
    }
  }

  /** The classes one compilation produced. */
  static final class Loader extends ClassLoader {
    private final Map<String, ClassFile> classes;

    Loader(Map<String, ClassFile> classes) {
      super(Compiler.class.getClassLoader());
      this.classes = classes;
    }

    @Override
    protected Class<?> findClass(String name) throws ClassNotFoundException {
      ClassFile file = classes.get(name);
      if (file == null) {
        throw new ClassNotFoundException(name);
      }
      byte[] bytes = file.bytes.toByteArray();
      return defineClass(name, bytes, 0, bytes.length);
    }
  }

  private static final List<String> OPTIONS = List.of("-proc:none", "-Xlint:none", "-g:lines");

  private final Files files;
  private final Object pool;
  private final Method getTask;

  Compiler() throws ReflectiveOperationException {
    JavaCompiler javac = ToolProvider.getSystemJavaCompiler();
    files = new Files(javac.getStandardFileManager(null, null, null));
    Class<?> type = Class.forName("com.sun.tools.javac.api.JavacTaskPool");
    pool = type.getConstructor(int.class).newInstance(1);
    Method found = null;
    for (Method method : type.getMethods()) {
      if (method.getName().equals("getTask")) {
        found = method;
      }
    }
    getTask = found;
  }

  /** Runs `use` with a task for the sources. Errors are added to `errors` as they're found. */
  <T> T with(
      List<Source> sources,
      List<Diagnostic<? extends JavaFileObject>> errors,
      Function<JavacTask, T> use)
      throws Exception {
    DiagnosticListener<JavaFileObject> listener =
        (diagnostic) -> {
          if (diagnostic.getKind() == Diagnostic.Kind.ERROR) {
            errors.add(diagnostic);
          }
        };
    Object worker =
        Proxy.newProxyInstance(
            Compiler.class.getClassLoader(),
            new Class<?>[] {getTask.getParameterTypes()[6]},
            (proxy, method, args) -> use.apply((JavacTask) args[0]));
    try {
      @SuppressWarnings("unchecked")
      T result =
          (T) getTask.invoke(pool, null, files, listener, OPTIONS, null, sources, worker);
      return result;
    } catch (InvocationTargetException e) {
      throw e.getCause() instanceof Exception ? (Exception) e.getCause() : e;
    }
  }

  /** Compiles the sources together, or returns null and fills `errors`. */
  Loader compile(List<Source> sources, List<Diagnostic<? extends JavaFileObject>> errors)
      throws Exception {
    files.classes = new HashMap<>();
    boolean ok = with(new ArrayList<>(sources), errors, JavacTask::call);
    return ok ? new Loader(files.classes) : null;
  }
}
