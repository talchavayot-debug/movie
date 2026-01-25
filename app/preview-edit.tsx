import { useState, useMemo } from "react";
import {
  Text,
  View,
  TouchableOpacity,
  FlatList,
  ScrollView,
  Alert,
  Platform,
} from "react-native";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import * as Haptics from "expo-haptics";

import { ScreenContainer } from "@/components/screen-container";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { useColors } from "@/hooks/use-colors";
import { useAppState, MediaItem } from "@/lib/store";

const IMAGE_DURATION = 2; // seconds per image
const INTRO_DURATION = 5; // seconds for intro
const OUTRO_DURATION = 5; // seconds for outro
const MAX_VIDEO_DURATION = 60; // maximum total duration

export default function PreviewEditScreen() {
  const router = useRouter();
  const colors = useColors();
  const { state, dispatch } = useAppState();
  
  const mediaItems = state.currentProject?.mediaItems || [];
  const selectedItems = useMemo(
    () => mediaItems.filter((item) => item.selected),
    [mediaItems]
  );

  // Calculate total duration
  const totalDuration = useMemo(() => {
    let duration = INTRO_DURATION + OUTRO_DURATION;
    selectedItems.forEach((item) => {
      if (item.type === "video") {
        // Videos are sped up 10x
        duration += (item.duration || 0) / 10;
      } else {
        duration += IMAGE_DURATION;
      }
    });
    return Math.round(duration);
  }, [selectedItems]);

  const isOverLimit = totalDuration > MAX_VIDEO_DURATION;

  const toggleItemSelection = (id: string) => {
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
    dispatch({ type: "TOGGLE_MEDIA_SELECTION", id });
  };

  const handleContinue = () => {
    if (selectedItems.length === 0) {
      Alert.alert("שגיאה", "יש לבחור לפחות פריט אחד");
      return;
    }

    if (isOverLimit) {
      Alert.alert(
        "הסרטון ארוך מדי",
        `הסרטון הנוכחי באורך ${totalDuration} שניות. המקסימום הוא ${MAX_VIDEO_DURATION} שניות. יש להסיר פריטים.`
      );
      return;
    }

    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }

    router.push("/music-select" as any);
  };

  const handleBack = () => {
    router.back();
  };

  const handleAddMore = () => {
    router.push("/media-select" as any);
  };

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  const getScoreBadgeColor = (score?: number) => {
    if (!score) return "bg-muted/30";
    if (score >= 75) return "bg-success/20";
    if (score >= 50) return "bg-warning/20";
    return "bg-error/20";
  };

  const getScoreTextColor = (score?: number) => {
    if (!score) return "text-muted";
    if (score >= 75) return "text-success";
    if (score >= 50) return "text-warning";
    return "text-error";
  };

  const renderMediaItem = ({ item, index }: { item: MediaItem; index: number }) => (
    <TouchableOpacity
      onPress={() => toggleItemSelection(item.id)}
      className={`mr-3 rounded-xl overflow-hidden border-2 ${
        item.selected ? "border-primary" : "border-transparent"
      }`}
      activeOpacity={0.8}
    >
      <View className="w-28 h-40">
        <Image
          source={{ uri: item.localUri || item.uri }}
          style={{ width: "100%", height: "100%" }}
          contentFit="cover"
        />
        
        {/* Video duration */}
        {item.type === "video" && (
          <View className="absolute bottom-1 left-1 bg-black/70 px-1.5 py-0.5 rounded">
            <Text className="text-white text-xs">
              {formatDuration((item.duration || 0) / 10)}
            </Text>
          </View>
        )}

        {/* AI Score badge */}
        <View className={`absolute top-1 left-1 px-1.5 py-0.5 rounded ${getScoreBadgeColor(item.aiScore)}`}>
          <Text className={`text-xs font-medium ${getScoreTextColor(item.aiScore)}`}>
            {item.aiScore || 0}
          </Text>
        </View>

        {/* Selection checkbox */}
        <View
          className={`absolute top-1 right-1 w-6 h-6 rounded-full border-2 items-center justify-center ${
            item.selected
              ? "bg-primary border-primary"
              : "bg-black/30 border-white"
          }`}
        >
          {item.selected && (
            <IconSymbol name="checkmark.circle.fill" size={20} color="#FFFFFF" />
          )}
        </View>

        {/* Blur warning */}
        {item.isBlurry && (
          <View className="absolute bottom-1 right-1 bg-error/80 px-1.5 py-0.5 rounded">
            <Text className="text-white text-xs">מטושטש</Text>
          </View>
        )}
      </View>
    </TouchableOpacity>
  );

  return (
    <ScreenContainer edges={["top", "left", "right"]}>
      {/* Header */}
      <View className="flex-row items-center justify-between px-4 py-3 border-b border-border">
        <TouchableOpacity onPress={handleBack} className="p-2">
          <IconSymbol name="arrow.left" size={24} color={colors.foreground} />
        </TouchableOpacity>
        
        <Text className="text-lg font-semibold text-foreground">
          עריכה וסידור
        </Text>

        <TouchableOpacity
          onPress={handleContinue}
          disabled={selectedItems.length === 0 || isOverLimit}
          className={`px-4 py-2 rounded-full ${
            selectedItems.length > 0 && !isOverLimit ? "bg-primary" : "bg-muted/30"
          }`}
        >
          <Text
            className={`font-semibold ${
              selectedItems.length > 0 && !isOverLimit ? "text-white" : "text-muted"
            }`}
          >
            המשך
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView className="flex-1" showsVerticalScrollIndicator={false}>
        {/* Duration Info */}
        <View className="px-4 py-4">
          <View className={`rounded-xl p-4 ${isOverLimit ? "bg-error/10" : "bg-surface"}`}>
            <View className="flex-row items-center justify-between">
              <View className="flex-row items-center gap-2">
                <IconSymbol
                  name="clock.fill"
                  size={20}
                  color={isOverLimit ? colors.error : colors.primary}
                />
                <Text className={`text-lg font-semibold ${isOverLimit ? "text-error" : "text-foreground"}`}>
                  {formatDuration(totalDuration)}
                </Text>
              </View>
              <Text className={`text-sm ${isOverLimit ? "text-error" : "text-muted"}`}>
                מקסימום {formatDuration(MAX_VIDEO_DURATION)}
              </Text>
            </View>
            
            {isOverLimit && (
              <Text className="text-sm text-error mt-2">
                הסרטון ארוך מדי. יש להסיר {Math.ceil((totalDuration - MAX_VIDEO_DURATION) / IMAGE_DURATION)} תמונות לפחות.
              </Text>
            )}
          </View>
        </View>

        {/* Selected Items Section */}
        <View className="px-4 mb-4">
          <View className="flex-row items-center justify-between mb-3">
            <Text className="text-lg font-semibold text-foreground">
              נבחרו ({selectedItems.length})
            </Text>
            <TouchableOpacity
              onPress={handleAddMore}
              className="flex-row items-center gap-1"
            >
              <IconSymbol name="plus.circle.fill" size={20} color={colors.primary} />
              <Text className="text-primary font-medium">הוסף עוד</Text>
            </TouchableOpacity>
          </View>

          {selectedItems.length > 0 ? (
            <FlatList
              data={selectedItems}
              renderItem={renderMediaItem}
              keyExtractor={(item) => item.id}
              horizontal
              showsHorizontalScrollIndicator={false}
            />
          ) : (
            <View className="bg-surface rounded-xl p-6 items-center">
              <IconSymbol name="photo.fill" size={40} color={colors.muted} />
              <Text className="text-muted mt-2">לא נבחרו פריטים</Text>
            </View>
          )}
        </View>

        {/* All Items Section */}
        <View className="px-4 mb-4">
          <Text className="text-lg font-semibold text-foreground mb-3">
            כל הפריטים ({mediaItems.length})
          </Text>
          
          <FlatList
            data={mediaItems}
            renderItem={renderMediaItem}
            keyExtractor={(item) => item.id}
            horizontal
            showsHorizontalScrollIndicator={false}
          />
        </View>

        {/* Legend */}
        <View className="px-4 py-4 bg-surface mx-4 rounded-xl mb-6">
          <Text className="text-sm font-semibold text-foreground mb-3">מקרא ציונים</Text>
          <View className="flex-row flex-wrap gap-4">
            <View className="flex-row items-center gap-2">
              <View className="w-4 h-4 rounded bg-success/20" />
              <Text className="text-xs text-muted">75+ מצוין</Text>
            </View>
            <View className="flex-row items-center gap-2">
              <View className="w-4 h-4 rounded bg-warning/20" />
              <Text className="text-xs text-muted">50-74 טוב</Text>
            </View>
            <View className="flex-row items-center gap-2">
              <View className="w-4 h-4 rounded bg-error/20" />
              <Text className="text-xs text-muted">0-49 נמוך</Text>
            </View>
          </View>
        </View>
      </ScrollView>

      {/* Bottom Action */}
      <View className="px-4 py-3 border-t border-border bg-background">
        <TouchableOpacity
          onPress={handleContinue}
          disabled={selectedItems.length === 0 || isOverLimit}
          className={`rounded-xl py-4 flex-row items-center justify-center gap-2 ${
            selectedItems.length > 0 && !isOverLimit ? "bg-primary" : "bg-muted/30"
          }`}
          activeOpacity={0.8}
        >
          <IconSymbol
            name="music.note"
            size={24}
            color={selectedItems.length > 0 && !isOverLimit ? "#FFFFFF" : colors.muted}
          />
          <Text
            className={`font-bold text-lg ${
              selectedItems.length > 0 && !isOverLimit ? "text-white" : "text-muted"
            }`}
          >
            בחר מוזיקה
          </Text>
        </TouchableOpacity>
      </View>
    </ScreenContainer>
  );
}
