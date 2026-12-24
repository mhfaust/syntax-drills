package drill;

import com.sun.source.tree.*;
import com.sun.source.util.JavacTask;
import com.sun.source.util.SourcePositions;
import com.sun.source.util.TreeScanner;
import com.sun.source.util.Trees;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.TreeMap;

/**
 * Reads the learner's parsed code once, to add Guard$ calls to it and to list the constructs it
 * uses. Everything is inserted within a line, so line numbers don't change.
 */
final class Instrument extends TreeScanner<Void, Void> {
  /** The code with Guard$ calls. */
  final String source;
  /**
   * Constructs used, e.g. `node:ENHANCED_FOR_LOOP`, `method:stream`, `new:ArrayList`, `var`,
   * `modifier:private`, `try-with-resources`, `text-block`.
   */
  final Set<String> constructs = new HashSet<>();
  /** The method behind each Guard$ slot, as `Class.method`; see `slotName`. */
  final List<String> slots = new ArrayList<>();

  /** Names the setup declares where the learner's code can clash with them. */
  final Set<String> given = new HashSet<>();

  private final Program program;
  private final CompilationUnitTree unit;
  private final SourcePositions positions;
  /* At one position, what closes a statement goes before what opens the next. */
  private final TreeMap<Integer, StringBuilder> closing = new TreeMap<>();
  private final TreeMap<Integer, StringBuilder> opening = new TreeMap<>();
  private String className = "";
  private String methodName = "<init>";

  Instrument(Program program, JavacTask task, CompilationUnitTree unit) {
    this.program = program;
    this.unit = unit;
    this.positions = Trees.instance(task).getSourcePositions();
    for (Tree type : unit.getTypeDecls()) {
      if (type instanceof ClassTree) {
        addGiven(((ClassTree) type).getMembers());
      }
    }
    scan(unit, null);
    this.source = insertAll();
  }

  /** `Point.move`. Lambdas share one slot per method: `Point.move lambda`. */
  static String slotName(String className, String methodName) {
    return className + "." + methodName;
  }

  /** Looks in the wrapper class and its `$run`, but not inside anything the setup declares. */
  private void addGiven(List<? extends Tree> declarations) {
    for (Tree tree : declarations) {
      if (tree instanceof MethodTree && ((MethodTree) tree).getName().contentEquals("$run")) {
        addGiven(((MethodTree) tree).getBody().getStatements());
      } else if (start(tree) >= 0 && line(tree) < program.codeStart) {
        if (tree instanceof VariableTree) {
          given.add(((VariableTree) tree).getName().toString());
        } else if (tree instanceof MethodTree) {
          given.add(((MethodTree) tree).getName().toString());
        } else if (tree instanceof ClassTree) {
          given.add(((ClassTree) tree).getSimpleName().toString());
        }
      }
    }
  }

  /* ------------------------------------------------------------ constructs */

  @Override
  public Void scan(Tree tree, Void p) {
    if (tree != null && inCode(tree)) {
      constructs.add("node:" + tree.getKind().name());
    }
    return super.scan(tree, p);
  }

  @Override
  public Void visitMethodInvocation(MethodInvocationTree node, Void p) {
    if (inCode(node)) {
      ExpressionTree target = node.getMethodSelect();
      constructs.add(
          "method:"
              + (target instanceof MemberSelectTree
                  ? ((MemberSelectTree) target).getIdentifier()
                  : target));
    }
    return super.visitMethodInvocation(node, p);
  }

  @Override
  public Void visitMemberReference(MemberReferenceTree node, Void p) {
    if (inCode(node)) {
      constructs.add("method:" + node.getName());
    }
    return super.visitMemberReference(node, p);
  }

  @Override
  public Void visitNewClass(NewClassTree node, Void p) {
    if (inCode(node)) {
      constructs.add("new:" + node.getIdentifier().toString().replaceAll("<.*", ""));
    }
    return super.visitNewClass(node, p);
  }

  @Override
  public Void visitLiteral(LiteralTree node, Void p) {
    if (inCode(node) && program.source.startsWith("\"\"\"", start(node))) {
      constructs.add("text-block");
    }
    return super.visitLiteral(node, p);
  }

  @Override
  public Void visitTry(TryTree node, Void p) {
    if (inCode(node) && !node.getResources().isEmpty()) {
      constructs.add("try-with-resources");
    }
    if (inCode(node) && node.getFinallyBlock() != null) {
      constructs.add("finally");
    }
    return super.visitTry(node, p);
  }

  @Override
  public Void visitModifiers(ModifiersTree node, Void p) {
    if (inCode(node)) {
      node.getFlags().forEach((flag) -> constructs.add("modifier:" + flag));
    }
    return super.visitModifiers(node, p);
  }

  @Override
  public Void visitAnnotation(AnnotationTree node, Void p) {
    if (inCode(node)) {
      constructs.add("annotation:" + node.getAnnotationType());
    }
    return super.visitAnnotation(node, p);
  }

  @Override
  public Void visitVariable(VariableTree node, Void p) {
    /* A missing type means `var`; lambda parameters, which also have none, don't come here. */
    if (node.getType() == null && inCode(node)) {
      constructs.add("var");
    }
    return super.visitVariable(node, p);
  }

  /* --------------------------------------------------------- where we are */

  @Override
  public Void visitClass(ClassTree node, Void p) {
    String outerClass = className;
    String outerMethod = methodName;
    className = node.getSimpleName().toString();
    methodName = "<init>";
    super.visitClass(node, p);
    className = outerClass;
    methodName = outerMethod;
    return null;
  }

  @Override
  public Void visitMethod(MethodTree node, Void p) {
    String outer = methodName;
    methodName = node.getName().toString();
    super.visitMethod(node, p);
    methodName = outer;
    return null;
  }

  @Override
  public Void visitLambdaExpression(LambdaExpressionTree node, Void p) {
    String outer = methodName;
    if (!methodName.endsWith(" lambda")) {
      methodName += " lambda";
    }
    for (VariableTree parameter : node.getParameters()) {
      scan(parameter.getType(), p);
    }
    scan(node.getBody(), p);
    methodName = outer;
    return null;
  }

  /* ---------------------------------------------------------- insertions */

  @Override
  public Void visitBlock(BlockTree node, Void p) {
    markAll(node.getStatements());
    return super.visitBlock(node, p);
  }

  @Override
  public Void visitCase(CaseTree node, Void p) {
    if (node.getCaseKind() == CaseTree.CaseKind.STATEMENT) {
      markAll(node.getStatements());
    } else if (node.getBody() instanceof StatementTree) {
      markBranch((StatementTree) node.getBody());
    } else {
      markResult(node.getBody());
    }
    return super.visitCase(node, p);
  }

  @Override
  public Void visitIf(IfTree node, Void p) {
    markBranch(node.getThenStatement());
    markBranch(node.getElseStatement());
    return super.visitIf(node, p);
  }

  @Override
  public Void visitWhileLoop(WhileLoopTree node, Void p) {
    guard(node.getStatement());
    return super.visitWhileLoop(node, p);
  }

  @Override
  public Void visitDoWhileLoop(DoWhileLoopTree node, Void p) {
    guard(node.getStatement());
    return super.visitDoWhileLoop(node, p);
  }

  @Override
  public Void visitForLoop(ForLoopTree node, Void p) {
    guard(node.getStatement());
    return super.visitForLoop(node, p);
  }

  @Override
  public Void visitEnhancedForLoop(EnhancedForLoopTree node, Void p) {
    guard(node.getStatement());
    return super.visitEnhancedForLoop(node, p);
  }

  private void markAll(List<? extends StatementTree> statements) {
    for (StatementTree statement : statements) {
      if (inCode(statement) && !isConstructorCall(statement)) {
        open(start(statement), mark(statement));
      }
    }
  }

  /** `this(...)` and `super(...)` must stay first in a constructor. */
  private static boolean isConstructorCall(StatementTree statement) {
    if (!(statement instanceof ExpressionStatementTree)) {
      return false;
    }
    ExpressionTree expression = ((ExpressionStatementTree) statement).getExpression();
    return expression instanceof MethodInvocationTree
        && ((MethodInvocationTree) expression)
            .getMethodSelect()
            .toString()
            .matches("(?s)(.*\\.)?(this|super)");
  }

  private void guard(StatementTree body) {
    if (!inCode(body)) {
      return;
    }
    if (body instanceof BlockTree) {
      open(start(body) + 1, "Guard$.tick();");
    } else {
      wrap(body, "Guard$.tick();");
    }
  }

  private void markBranch(StatementTree body) {
    if (body != null && !(body instanceof BlockTree) && inCode(body)) {
      wrap(body, "");
    }
  }

  /**
   * In a switch expression, `case 1 -> value;` becomes `case 1 -> {...yield value;}`. Skipped if
   * there's a comment before the semicolon, which only costs a less exact line.
   */
  private void markResult(Tree value) {
    int semicolon = program.source.indexOf(';', end(value));
    if (inCode(value) && program.source.substring(end(value), semicolon).isBlank()) {
      open(start(value), "{" + mark(value) + "yield ");
      closing.computeIfAbsent(semicolon + 1, (k) -> new StringBuilder()).append('}');
    }
  }

  private void wrap(StatementTree body, String first) {
    open(start(body), "{" + first + mark(body));
    closing.computeIfAbsent(end(body), (k) -> new StringBuilder()).append('}');
  }

  private String mark(Tree statement) {
    String name = slotName(className, methodName);
    int slot = slots.indexOf(name);
    if (slot < 0) {
      slot = slots.size();
      slots.add(name);
    }
    return "Guard$.at(" + slot + "," + program.codeLine(line(statement)) + ");";
  }

  private void open(int position, String text) {
    opening.computeIfAbsent(position, (k) -> new StringBuilder()).append(text);
  }

  private String insertAll() {
    StringBuilder result = new StringBuilder(program.source);
    Set<Integer> all = new HashSet<>(closing.keySet());
    all.addAll(opening.keySet());
    List<Integer> sorted = new ArrayList<>(all);
    sorted.sort((a, b) -> b - a);
    for (int position : sorted) {
      result.insert(
          position,
          "" + closing.getOrDefault(position, new StringBuilder())
              + opening.getOrDefault(position, new StringBuilder()));
    }
    return result.toString();
  }

  private int start(Tree tree) {
    return (int) positions.getStartPosition(unit, tree);
  }

  private int end(Tree tree) {
    return (int) positions.getEndPosition(unit, tree);
  }

  private long line(Tree tree) {
    return unit.getLineMap().getLineNumber(start(tree));
  }

  private boolean inCode(Tree tree) {
    return start(tree) >= 0 && program.inCode(line(tree));
  }
}
