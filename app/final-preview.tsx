import { useState } from "react";
import {
  Text,
  View,
  TouchableOpacity,
  Alert,
  Platform,
  Share,
} from "react-native";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import * as Haptics from "expo-haptics";

import { ScreenContainer } from "@/components/screen-container";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { useColors } from "@/hooks/use-colors";
import { useAppState } from "@/lib/store";

export default function FinalPreviewScreen() {
  const router = useRouter();
  const colors = useColors();
  const { state, dispatch } = useAppState();
  
  const [isPlaying, setIsPlaying] = useState(false);

  const project = state.currentProject;
  const selectedItems = project?.mediaItems.filter((m) => m.selected) || [];
  const firstItem = selectedItems[0];

  const handlePlay = () => {
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
    setIsPlaying(!isPlaying);
    // In a real app, this would play the generated video
  };

  const handleShare = async () => {
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }

    try {
      await Share.share({
        message: `צפה בסרטון ההיילייטס: ${project?.title}`,
        // In a real app, this would include the actual video URL
      });
    } catch (error) {
      console.error("Share error:", error);
    }
  };

  const handleSave = () => {
    if (Platform.OS !== "web") {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
    
    Alert.alert(
      "נשמר בהצלחה!",
      "הסרטון נשמר לגלריה שלך",
      [{ text: "אישור" }]
    );
  };

  const handleEdit = () => {
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
    
    dispatch({
      type: "UPDATE_CURRENT_PROJECT",
      updates: { status: "draft", outputUri: undefined },
    });
    
    router.push("/preview-edit" as any);
  };

  const handleNewVideo = () => {
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }
    
    dispatch({ type: "SET_CURRENT_PROJECT", project: null });
    router.replace("/(tabs)" as any);
  };

  const handleBack = () => {
    router.replace("/(tabs)" as any);
  };

  return (
    <ScreenContainer edges={["top", "left", "right"]}>
      {/* Header */}
      <View className="flex-row items-center justify-between px-4 py-3 border-b border-border">
        <TouchableOpacity onPress={handleBack} className="p-2">
          <IconSymbol name="arrow.left" size={24} color={colors.foreground} />
        </TouchableOpacity>
        
        <Text className="text-lg font-semibold text-foreground">
          {project?.title || "הסרטון שלך"}
        </Text>

        <TouchableOpacity onPress={handleShare} className="p-2">
          <IconSymbol name="square.and.arrow.up" size={24} color={colors.primary} />
        </TouchableOpacity>
      </View>

      {/* Video Preview Area */}
      <View className="flex-1 bg-black items-center justify-center">
        {/* Thumbnail/Preview */}
        <View className="w-full aspect-[9/16] max-h-[70%] relative">
          {firstItem ? (
            <Image
              source={{ uri: firstItem.localUri || firstItem.uri }}
              style={{ width: "100%", height: "100%" }}
              contentFit="cover"
            />
          ) : (
            <View className="flex-1 bg-surface items-center justify-center">
              <IconSymbol name="video.fill" size={64} color={colors.muted} />
            </View>
          )}

          {/* Play Button Overlay */}
          <TouchableOpacity
            onPress={handlePlay}
            className="absolute inset-0 items-center justify-center"
            activeOpacity={0.8}
          >
            <View className="w-20 h-20 rounded-full bg-white/90 items-center justify-center shadow-lg">
              <IconSymbol
                name={isPlaying ? "checkmark.circle.fill" : "play.fill"}
                size={40}
                color={colors.primary}
              />
            </View>
          </TouchableOpacity>

          {/* Watermark Preview - Business Logo */}
          <View className="absolute bottom-4 right-4 opacity-70">
            <Image
              source={require("@/assets/images/business-logo-transparent.png")}
              style={{ width: 60, height: 60 }}
              contentFit="contain"
            />
          </View>

          {/* Duration Badge */}
          <View className="absolute top-4 left-4 bg-black/70 px-3 py-1 rounded-full">
            <Text className="text-white text-sm font-medium">
              {selectedItems.length} פריטים
            </Text>
          </View>
        </View>
      </View>

      {/* Action Buttons */}
      <View className="px-4 py-4 bg-background border-t border-border">
        {/* Primary Actions */}
        <View className="flex-row gap-3 mb-4">
          <TouchableOpacity
            onPress={handleSave}
            className="flex-1 bg-primary rounded-xl py-4 flex-row items-center justify-center gap-2"
            activeOpacity={0.8}
          >
            <IconSymbol name="arrow.down.circle.fill" size={24} color="#FFFFFF" />
            <Text className="text-white font-bold text-base">שמור לגלריה</Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={handleShare}
            className="flex-1 bg-surface border border-border rounded-xl py-4 flex-row items-center justify-center gap-2"
            activeOpacity={0.8}
          >
            <IconSymbol name="square.and.arrow.up" size={24} color={colors.foreground} />
            <Text className="text-foreground font-bold text-base">שתף</Text>
          </TouchableOpacity>
        </View>

        {/* Secondary Actions */}
        <View className="flex-row gap-3">
          <TouchableOpacity
            onPress={handleEdit}
            className="flex-1 bg-surface border border-border rounded-xl py-3 flex-row items-center justify-center gap-2"
            activeOpacity={0.8}
          >
            <IconSymbol name="gear" size={20} color={colors.muted} />
            <Text className="text-muted font-medium">ערוך</Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={handleNewVideo}
            className="flex-1 bg-surface border border-border rounded-xl py-3 flex-row items-center justify-center gap-2"
            activeOpacity={0.8}
          >
            <IconSymbol name="plus.circle.fill" size={20} color={colors.muted} />
            <Text className="text-muted font-medium">סרטון חדש</Text>
          </TouchableOpacity>
        </View>
      </View>
    </ScreenContainer>
  );
}
