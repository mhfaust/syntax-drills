package drill;

import java.util.Map;
import java.util.StringJoiner;

/** Just enough JSON to send a grade to the JavaScript side. Its strings are also valid Java. */
final class Json {
  private Json() {}

  static String string(String text) {
    StringBuilder out = new StringBuilder("\"");
    for (char c : text.toCharArray()) {
      switch (c) {
        case '"':
          out.append("\\\"");
          break;
        case '\\':
          out.append("\\\\");
          break;
        case '\n':
          out.append("\\n");
          break;
        case '\r':
          out.append("\\r");
          break;
        case '\t':
          out.append("\\t");
          break;
        default:
          out.append(c < ' ' ? String.format("\\u%04x", (int) c) : String.valueOf(c));
      }
    }
    return out.append('"').toString();
  }

  /** Values are strings, or numbers and nested JSON given as non-strings. */
  static String object(Map<String, Object> fields) {
    StringJoiner out = new StringJoiner(",", "{", "}");
    fields.forEach(
        (key, value) ->
            out.add(string(key) + ":" + (value instanceof String ? string((String) value) : value)));
    return out.toString();
  }
}
