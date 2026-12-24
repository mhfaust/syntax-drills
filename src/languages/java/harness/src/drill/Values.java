package drill;

import java.lang.reflect.Array;
import java.lang.reflect.Field;
import java.lang.reflect.Modifier;
import java.util.Iterator;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.StringJoiner;

/** Comparing and showing the values two runs produced. */
final class Values {
  private static final int MAX_SHOWN = 120;

  private Values() {}

  /**
   * Equal the way an exercise means it: `int` or `long`, `ArrayList` or `List.of` don't matter,
   * but `2` and `2.0` do. Classes in the code exist once per run, so they're compared by name
   * and fields.
   */
  static boolean same(Object a, Object b) {
    if (a == b) {
      return true;
    }
    if (a == null || b == null) {
      return false;
    }
    if (isWhole(a) && isWhole(b)) {
      return ((Number) a).longValue() == ((Number) b).longValue();
    }
    if (isDecimal(a) && isDecimal(b)) {
      double x = ((Number) a).doubleValue();
      double y = ((Number) b).doubleValue();
      return Double.compare(x, y) == 0
          || Math.abs(x - y) <= 1e-9 * Math.max(1, Math.max(Math.abs(x), Math.abs(y)));
    }
    if (a.getClass().isArray() && b.getClass().isArray()) {
      if (!componentName(a).equals(componentName(b)) || Array.getLength(a) != Array.getLength(b)) {
        return false;
      }
      for (int i = 0; i < Array.getLength(a); i++) {
        if (!same(Array.get(a, i), Array.get(b, i))) {
          return false;
        }
      }
      return true;
    }
    if (a instanceof List && b instanceof List) {
      return sameInOrder((List<?>) a, (List<?>) b);
    }
    if (a instanceof Set && b instanceof Set) {
      return sameInAnyOrder((Set<?>) a, (Set<?>) b);
    }
    if (a instanceof Map && b instanceof Map) {
      return sameInAnyOrder(((Map<?, ?>) a).entrySet(), ((Map<?, ?>) b).entrySet());
    }
    if (a instanceof Map.Entry && b instanceof Map.Entry) {
      Map.Entry<?, ?> x = (Map.Entry<?, ?>) a;
      Map.Entry<?, ?> y = (Map.Entry<?, ?>) b;
      return same(x.getKey(), y.getKey()) && same(x.getValue(), y.getValue());
    }
    if (a instanceof Optional && b instanceof Optional) {
      return same(((Optional<?>) a).orElse(null), ((Optional<?>) b).orElse(null));
    }
    if (a instanceof StringBuilder && b instanceof StringBuilder) {
      return a.toString().equals(b.toString());
    }
    if (isFromCode(a) && isFromCode(b)) {
      return name(a.getClass()).equals(name(b.getClass()))
          && (a instanceof Enum
              ? ((Enum<?>) a).name().equals(((Enum<?>) b).name())
              : sameFields(a, b));
    }
    return a.equals(b);
  }

  private static boolean sameInOrder(List<?> a, List<?> b) {
    if (a.size() != b.size()) {
      return false;
    }
    Iterator<?> other = b.iterator();
    for (Object item : a) {
      if (!same(item, other.next())) {
        return false;
      }
    }
    return true;
  }

  private static boolean sameInAnyOrder(Set<?> a, Set<?> b) {
    return a.size() == b.size()
        && a.stream().allMatch((x) -> b.stream().anyMatch((y) -> same(x, y)));
  }

  private static boolean sameFields(Object a, Object b) {
    try {
      for (Field field : a.getClass().getDeclaredFields()) {
        if (Modifier.isStatic(field.getModifiers()) || field.isSynthetic()) {
          continue;
        }
        Field other = b.getClass().getDeclaredField(field.getName());
        field.setAccessible(true);
        other.setAccessible(true);
        if (!same(field.get(a), other.get(b))) {
          return false;
        }
      }
      return true;
    } catch (ReflectiveOperationException e) {
      return false;
    }
  }

  static boolean isWhole(Object value) {
    return value instanceof Integer
        || value instanceof Long
        || value instanceof Short
        || value instanceof Byte;
  }

  static boolean isDecimal(Object value) {
    return value instanceof Double || value instanceof Float;
  }

  private static boolean isFromCode(Object value) {
    return value.getClass().getClassLoader() instanceof Compiler.Loader;
  }

  private static String componentName(Object array) {
    return name(array.getClass().getComponentType());
  }

  /** A type's name as written in code: `Point`, not `Drill$1Point`. */
  static String name(Class<?> type) {
    return type.isArray() ? name(type.getComponentType()) + "[]" : type.getSimpleName();
  }

  /** The value as the learner might write it, shortened if it's long. */
  static String show(Object value) {
    String text = text(value);
    return text.length() <= MAX_SHOWN ? text : text.substring(0, MAX_SHOWN - 1) + "…";
  }

  /** Also says the type, for when two values look alike or aren't the same kind of thing. */
  static String showWithType(Object value) {
    if (value == null) {
      return "null";
    }
    String type =
        value instanceof List ? "List"
            : value instanceof Set ? "Set"
            : value instanceof Map ? "Map"
            : value instanceof Integer ? "int"
            : value instanceof Character ? "char"
            : isWhole(value) || isDecimal(value) || value instanceof Boolean
                ? name(value.getClass()).toLowerCase()
            : name(value.getClass());
    return show(value) + " (" + type + ")";
  }

  private static String text(Object value) {
    if (value instanceof String) {
      return Json.string((String) value);
    }
    if (value instanceof Character) {
      return "'" + value + "'";
    }
    if (value instanceof List || value instanceof Set) {
      StringJoiner items = new StringJoiner(", ", "[", "]");
      ((Iterable<?>) value).forEach((item) -> items.add(text(item)));
      return items.toString();
    }
    if (value instanceof Map) {
      StringJoiner items = new StringJoiner(", ", "{", "}");
      ((Map<?, ?>) value).forEach((k, v) -> items.add(text(k) + "=" + text(v)));
      return items.toString();
    }
    if (value != null && value.getClass().isArray()) {
      StringJoiner items = new StringJoiner(", ", "{", "}");
      for (int i = 0; i < Array.getLength(value); i++) {
        items.add(text(Array.get(value, i)));
      }
      return items.toString();
    }
    return Objects.toString(value);
  }
}
