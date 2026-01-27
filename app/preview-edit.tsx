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
const MAX_VIDEO_DURATION = 75; // maximum total duration (updated from 60)
const VIDEO_SPEED_FACTOR = 10; // videos are sped up 10x

export default function PreviewEditScreen() {
  const router = useRouter();
  const colors = useColors();
  const { state, dispatch } = useAppState();
  const [showRejected, setShowRejected] = useState(false);
  
  const mediaItems = state.currentProject?.mediaItems || [];
  
  // Separate selected and rejected items
  const selectedItems = useMemo(
    () => mediaItems.filter((item) => item.selected),
    [mediaItems]
  );
  
  const rejectedItems = useMemo(
    () => mediaItems.filter((item) => !item.selected),
    [mediaItems]
  );

  // Calculate total duration
  const totalDuration = useMemo(() => {
    let duration = INTRO_DURATION + OUTRO_DURATION;
    selectedItems.forEach((item) => {
      if (item.type === "video") {
        duration += (item.duration || 0) / VIDEO_SPEED_FACTOR;
      } else {
        duration += IMAGE_DURATION;
      }
    });
    return Math.round(duration);
  }, [selectedItems]);

  // Calculate available time
  const availableTime = MAX_VIDEO_DURATION - INTRO_DURATION - OUTRO_DURATION;
  const usedContentTime = totalDuration - INTRO_DURATION - OUTRO_DURATION;
  const isOverLimit = totalDuration > MAX_VIDEO_DURATION;

  // Swap a selected item with a rejected item
  const handleSwap = (selectedId: string, rejectedId: string) => {
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }
    
    // Deselect the selected item
    dispatch({ type: "UPDATE_MEDIA_ITEM", id: selectedId, updates: { selected: false } });
    // Select the rejected item
    dispatch({ type: "UPDATE_MEDIA_ITEM", id: rejectedId, updates: { selected: true } });
  };

  const toggleItemSelection = (id: string) => {
    const item = mediaItems.find(i => i.id === id);
    if (!item) return;
    
    // If trying to select a rejected item, check if there's room
    if (!item.selected) {
      const itemDuration = item.type === "video" 
        ? (item.duration || 0) / VIDEO_SPEED_FACTOR 
        : IMAGE_DURATION;
      
      if (usedContentTime + itemDuration > availableTime) {
        Alert.alert(
          "אין מספיק מקום",
          "כדי להוסיף את הפריט הזה, יש להסיר פריט אחר קודם. לחץ על פריט נבחר כדי להסיר אותו.",
          [{ text: "הבנתי", style: "default" }]
        );
        return;
      }
    }
    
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

  const renderSelectedItem = ({ item }: { item: MediaItem }) => (
    <TouchableOpacity
      onPress={() => toggleItemSelection(item.id)}
      className="mr-3 rounded-xl overflow-hidden border-2 border-primary"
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
              {formatDuration((item.duration || 0) / VIDEO_SPEED_FACTOR)}
            </Text>
          </View>
        )}

        {/* AI Score badge */}
        <View className={`absolute top-1 left-1 px-1.5 py-0.5 rounded ${getScoreBadgeColor(item.aiScore)}`}>
          <Text className={`text-xs font-medium ${getScoreTextColor(item.aiScore)}`}>
            {item.aiScore || 0}
          </Text>
        </View>

        {/* Selection indicator */}
        <View className="absolute top-1 right-1 w-6 h-6 rounded-full bg-primary items-center justify-center">
          <IconSymbol name="checkmark.circle.fill" size={20} color="#FFFFFF" />
        </View>

        {/* Smile indicator */}
        {item.hasSmile && (
          <View className="absolute bottom-1 right-1 bg-success/80 px-1.5 py-0.5 rounded">
            <Text className="text-white text-xs">😊</Text>
          </View>
        )}
      </View>
    </TouchableOpacity>
  );

  const renderRejectedItem = ({ item }: { item: MediaItem }) => (
    <TouchableOpacity
      onPress={() => toggleItemSelection(item.id)}
      className="mr-3 rounded-xl overflow-hidden border-2 border-transparent opacity-70"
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
              {formatDuration((item.duration || 0) / VIDEO_SPEED_FACTOR)}
            </Text>
          </View>
        )}

        {/* AI Score badge */}
        <View className={`absolute top-1 left-1 px-1.5 py-0.5 rounded ${getScoreBadgeColor(item.aiScore)}`}>
          <Text className={`text-xs font-medium ${getScoreTextColor(item.aiScore)}`}>
            {item.aiScore || 0}
          </Text>
        </View>

        {/* Add button */}
        <View className="absolute top-1 right-1 w-6 h-6 rounded-full bg-black/50 border border-white items-center justify-center">
          <IconSymbol name="plus.circle.fill" size={16} color="#FFFFFF" />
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
          עריכה והחלפה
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
            
            {/* Progress bar */}
            <View className="mt-3">
              <View className="h-2 bg-muted/20 rounded-full overflow-hidden">
                <View
                  className={`h-full rounded-full ${isOverLimit ? "bg-error" : "bg-primary"}`}
                  style={{ width: `${Math.min(100, (totalDuration / MAX_VIDEO_DURATION) * 100)}%` }}
                />
              </View>
            </View>
            
            {isOverLimit && (
              <Text className="text-sm text-error mt-2">
                הסרטון ארוך מדי. יש להסיר {Math.ceil((totalDuration - MAX_VIDEO_DURATION) / IMAGE_DURATION)} תמונות לפחות.
              </Text>
            )}
          </View>
        </View>

        {/* AI Selection Summary */}
        <View className="px-4 mb-4">
          <View className="bg-primary/10 rounded-xl p-4">
            <View className="flex-row items-center gap-2 mb-2">
              <IconSymbol name="gear" size={20} color={colors.primary} />
              <Text className="text-base font-semibold text-foreground">
                הבינה המלאכותית בחרה עבורך
              </Text>
            </View>
            <Text className="text-sm text-muted">
              נבחרו {selectedItems.length} פריטים מתוך {mediaItems.length} לפי איכות, חיוכים וגיוון.
              {rejectedItems.length > 0 && ` ${rejectedItems.length} פריטים נשארו בצד - תוכל להחליף אם תרצה.`}
            </Text>
          </View>
        </View>

        {/* Selected Items Section */}
        <View className="px-4 mb-4">
          <View className="flex-row items-center justify-between mb-3">
            <Text className="text-lg font-semibold text-foreground">
              בסרטון ({selectedItems.length})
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
              renderItem={renderSelectedItem}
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
          
          <Text className="text-xs text-muted mt-2 text-center">
            לחץ על פריט כדי להסיר אותו מהסרטון
          </Text>
        </View>

        {/* Rejected Items Section */}
        {rejectedItems.length > 0 && (
          <View className="px-4 mb-4">
            <TouchableOpacity
              onPress={() => setShowRejected(!showRejected)}
              className="flex-row items-center justify-between mb-3"
            >
              <Text className="text-lg font-semibold text-foreground">
                לא נבחרו ({rejectedItems.length})
              </Text>
              <View className="flex-row items-center gap-1">
                <Text className="text-muted text-sm">
                  {showRejected ? "הסתר" : "הצג"}
                </Text>
                <IconSymbol
                  name={showRejected ? "chevron.up" : "chevron.down"}
                  size={16}
                  color={colors.muted}
                />
              </View>
            </TouchableOpacity>

            {showRejected && (
              <>
                <FlatList
                  data={rejectedItems}
                  renderItem={renderRejectedItem}
                  keyExtractor={(item) => item.id}
                  horizontal
                  showsHorizontalScrollIndicator={false}
                />
                <Text className="text-xs text-muted mt-2 text-center">
                  לחץ על פריט כדי להוסיף אותו לסרטון (אם יש מקום)
                </Text>
              </>
            )}
          </View>
        )}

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
