// Fallback for using MaterialIcons on Android and web.

import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { SymbolWeight, SymbolViewProps } from "expo-symbols";
import { ComponentProps } from "react";
import { OpaqueColorValue, type StyleProp, type TextStyle } from "react-native";

type IconMapping = Record<SymbolViewProps["name"], ComponentProps<typeof MaterialIcons>["name"]>;
type IconSymbolName = keyof typeof MAPPING;

/**
 * Add your SF Symbols to Material Icons mappings here.
 * - see Material Icons in the [Icons Directory](https://icons.expo.fyi).
 * - see SF Symbols in the [SF Symbols](https://developer.apple.com/sf-symbols/) app.
 */
const MAPPING = {
  "house.fill": "home",
  "paperplane.fill": "send",
  "chevron.left.forwardslash.chevron.right": "code",
  "chevron.right": "chevron-right",
  "plus.circle.fill": "add-circle",
  "photo.fill": "photo",
  "video.fill": "videocam",
  "music.note": "music-note",
  "gear": "settings",
  "play.fill": "play-arrow",
  "checkmark.circle.fill": "check-circle",
  "xmark.circle.fill": "cancel",
  "arrow.left": "arrow-back",
  "square.and.arrow.up": "share",
  "arrow.down.circle.fill": "download",
  "trash.fill": "delete",
  "folder.fill": "folder",
  "clock.fill": "schedule",
  "chevron.up": "expand-less",
  "chevron.down": "expand-more",
  "arrow.left.arrow.right": "swap-horiz",
  "stop.fill": "stop",
  // Transition icons
  "shuffle": "shuffle",
  "circle.fill": "circle",
  "arrow.right": "arrow-forward",
  "arrow.up": "arrow-upward",
  "arrow.down": "arrow-downward",
  "plus.magnifyingglass": "zoom-in",
  "minus.magnifyingglass": "zoom-out",
  "rectangle.lefthalf.filled": "vertical-split",
  "rectangle.righthalf.filled": "vertical-split",
  "sparkles": "auto-awesome",
} as IconMapping;

/**
 * An icon component that uses native SF Symbols on iOS, and Material Icons on Android and web.
 * This ensures a consistent look across platforms, and optimal resource usage.
 * Icon `name`s are based on SF Symbols and require manual mapping to Material Icons.
 */
export function IconSymbol({
  name,
  size = 24,
  color,
  style,
}: {
  name: IconSymbolName;
  size?: number;
  color: string | OpaqueColorValue;
  style?: StyleProp<TextStyle>;
  weight?: SymbolWeight;
}) {
  return <MaterialIcons color={color} size={size} name={MAPPING[name]} style={style} />;
}
