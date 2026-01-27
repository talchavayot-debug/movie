import { useState, useMemo, useRef } from "react";
import {
  Text,
  View,
  TouchableOpacity,
  ScrollView,
  Alert,
  Platform,
  Modal,
} from "react-native";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import * as Haptics from "expo-haptics";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  runOnJS,
} from "react-native-reanimated";
import { Gesture, GestureDetector } from "react-native-gesture-handler";

import { ScreenContainer } from "@/components/screen-container";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { useColors } from "@/hooks/use-colors";
import { useAppState, MediaItem, TRANSITION_TYPES, TransitionType } from "@/lib/store";

const IMAGE_DURATION = 2; // seconds per image
const INTRO_DURATION = 5; // seconds for intro
const OUTRO_DURATION = 5; // seconds for outro
const MAX_VIDEO_DURATION = 75; // maximum total duration
const VIDEO_SPEED_FACTOR = 10; // videos are sped up 10x

const ITEM_WIDTH = 112; // w-28 = 7rem = 112px
const ITEM_MARGIN = 12; // mr-3 = 0.75rem = 12px
const ITEM_TOTAL_WIDTH = ITEM_WIDTH + ITEM_MARGIN;

export default function PreviewEditScreen() {
  const router = useRouter();
  const colors = useColors();
  const { state, dispatch } = useAppState();
  const [showRejected, setShowRejected] = useState(false);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [transitionModalItem, setTransitionModalItem] = useState<MediaItem | null>(null);
  const scrollViewRef = useRef<ScrollView>(null);
  
  const mediaItems = state.currentProject?.mediaItems || [];
  
  // Separate selected and rejected items, maintaining order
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

  const moveItem = (fromIndex: number, toIndex: number) => {
    if (fromIndex === toIndex) return;
    
    // Get the actual indices in the full mediaItems array
    const selectedIds = selectedItems.map(item => item.id);
    const fromId = selectedIds[fromIndex];
    const toId = selectedIds[toIndex];
    
    // Find actual indices in mediaItems
    const actualFromIndex = mediaItems.findIndex(item => item.id === fromId);
    const actualToIndex = mediaItems.findIndex(item => item.id === toId);
    
    if (actualFromIndex !== -1 && actualToIndex !== -1) {
      dispatch({ type: "REORDER_MEDIA", fromIndex: actualFromIndex, toIndex: actualToIndex });
    }
  };

  const setItemTransition = (itemId: string, transition: TransitionType) => {
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
    dispatch({ 
      type: "UPDATE_MEDIA_ITEM", 
      id: itemId, 
      updates: { transition } 
    });
    setTransitionModalItem(null);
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

  const getTransitionName = (transition?: TransitionType) => {
    if (!transition || transition === "random") return "אקראי";
    const found = TRANSITION_TYPES.find(t => t.id === transition);
    return found?.name || "אקראי";
  };

  // Draggable item component
  const DraggableItem = ({ item, index }: { item: MediaItem; index: number }) => {
    const translateX = useSharedValue(0);
    const translateY = useSharedValue(0);
    const scale = useSharedValue(1);
    const zIndex = useSharedValue(0);
    const startX = useSharedValue(0);

    const triggerHaptic = () => {
      if (Platform.OS !== "web") {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      }
    };

    const handleDragEnd = (newIndex: number) => {
      moveItem(index, newIndex);
    };

    const gesture = Gesture.Pan()
      .onStart(() => {
        scale.value = withSpring(1.1);
        zIndex.value = 100;
        startX.value = translateX.value;
        runOnJS(setDraggingId)(item.id);
        runOnJS(triggerHaptic)();
      })
      .onUpdate((event) => {
        translateX.value = startX.value + event.translationX;
        translateY.value = event.translationY * 0.3; // Limit vertical movement
      })
      .onEnd(() => {
        // Calculate new index based on drag distance
        const moveBy = Math.round(translateX.value / ITEM_TOTAL_WIDTH);
        const newIndex = Math.max(0, Math.min(selectedItems.length - 1, index + moveBy));
        
        translateX.value = withSpring(0);
        translateY.value = withSpring(0);
        scale.value = withSpring(1);
        zIndex.value = 0;
        
        runOnJS(setDraggingId)(null);
        if (newIndex !== index) {
          runOnJS(handleDragEnd)(newIndex);
        }
      })
      .runOnJS(true);

    const animatedStyle = useAnimatedStyle(() => ({
      transform: [
        { translateX: translateX.value },
        { translateY: translateY.value },
        { scale: scale.value },
      ],
      zIndex: zIndex.value,
    }));

    return (
      <GestureDetector gesture={gesture}>
        <Animated.View style={animatedStyle} className="mr-3">
          <View className="rounded-xl overflow-hidden border-2 border-primary">
            <TouchableOpacity
              onPress={() => toggleItemSelection(item.id)}
              activeOpacity={0.9}
            >
              <View className="w-28 h-36">
                <Image
                  source={{ uri: item.localUri || item.uri }}
                  style={{ width: "100%", height: "100%" }}
                  contentFit="cover"
                />
                
                {/* Order number */}
                <View className="absolute top-1 left-1 w-6 h-6 rounded-full bg-primary items-center justify-center">
                  <Text className="text-white text-xs font-bold">{index + 1}</Text>
                </View>

                {/* AI Score badge */}
                <View className={`absolute top-1 right-8 px-1.5 py-0.5 rounded ${getScoreBadgeColor(item.aiScore)}`}>
                  <Text className={`text-xs font-medium ${getScoreTextColor(item.aiScore)}`}>
                    {item.aiScore || 0}
                  </Text>
                </View>

                {/* Drag handle indicator */}
                <View className="absolute top-1 right-1 w-6 h-6 rounded-full bg-black/50 items-center justify-center">
                  <IconSymbol name="arrow.left.arrow.right" size={12} color="#FFFFFF" />
                </View>

                {/* Video duration */}
                {item.type === "video" && (
                  <View className="absolute bottom-1 left-1 bg-black/70 px-1.5 py-0.5 rounded">
                    <Text className="text-white text-xs">
                      {formatDuration((item.duration || 0) / VIDEO_SPEED_FACTOR)}
                    </Text>
                  </View>
                )}

                {/* Smile indicator */}
                {item.hasSmile && (
                  <View className="absolute bottom-1 right-1 bg-success/80 px-1.5 py-0.5 rounded">
                    <Text className="text-white text-xs">😊</Text>
                  </View>
                )}
              </View>
            </TouchableOpacity>
            
            {/* Transition selector button */}
            <TouchableOpacity
              onPress={() => setTransitionModalItem(item)}
              className="bg-secondary/90 py-1.5 px-2 flex-row items-center justify-center gap-1"
              activeOpacity={0.8}
            >
              <IconSymbol name="sparkles" size={12} color="#FFFFFF" />
              <Text className="text-white text-xs font-medium" numberOfLines={1}>
                {getTransitionName(item.transition)}
              </Text>
            </TouchableOpacity>
          </View>
        </Animated.View>
      </GestureDetector>
    );
  };

  const renderRejectedItem = (item: MediaItem) => (
    <TouchableOpacity
      key={item.id}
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

  // Transition selection modal
  const TransitionModal = () => {
    if (!transitionModalItem) return null;

    return (
      <Modal
        visible={!!transitionModalItem}
        transparent
        animationType="slide"
        onRequestClose={() => setTransitionModalItem(null)}
      >
        <View className="flex-1 justify-end bg-black/50">
          <View className="bg-background rounded-t-3xl max-h-[70%]">
            {/* Header */}
            <View className="flex-row items-center justify-between px-4 py-4 border-b border-border">
              <Text className="text-lg font-semibold text-foreground">בחר מעבר</Text>
              <TouchableOpacity onPress={() => setTransitionModalItem(null)}>
                <IconSymbol name="xmark.circle.fill" size={28} color={colors.muted} />
              </TouchableOpacity>
            </View>

            {/* Preview thumbnail */}
            <View className="items-center py-4">
              <View className="w-20 h-28 rounded-lg overflow-hidden">
                <Image
                  source={{ uri: transitionModalItem.localUri || transitionModalItem.uri }}
                  style={{ width: "100%", height: "100%" }}
                  contentFit="cover"
                />
              </View>
              <Text className="text-sm text-muted mt-2">
                מעבר לתמונה הבאה
              </Text>
            </View>

            {/* Transition options */}
            <ScrollView className="px-4 pb-8">
              <View className="flex-row flex-wrap justify-center gap-3">
                {TRANSITION_TYPES.map((transition) => {
                  const isSelected = (transitionModalItem.transition || "random") === transition.id;
                  return (
                    <TouchableOpacity
                      key={transition.id}
                      onPress={() => setItemTransition(transitionModalItem.id, transition.id)}
                      className={`w-[30%] p-3 rounded-xl border-2 items-center ${
                        isSelected 
                          ? "border-primary bg-primary/10" 
                          : "border-border bg-surface"
                      }`}
                      activeOpacity={0.7}
                    >
                      <View className={`w-10 h-10 rounded-full items-center justify-center mb-2 ${
                        isSelected ? "bg-primary" : "bg-muted/20"
                      }`}>
                        <IconSymbol 
                          name={transition.icon as any} 
                          size={20} 
                          color={isSelected ? "#FFFFFF" : colors.foreground} 
                        />
                      </View>
                      <Text className={`text-xs font-medium text-center ${
                        isSelected ? "text-primary" : "text-foreground"
                      }`}>
                        {transition.name}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>
    );
  };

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

      <ScrollView 
        ref={scrollViewRef}
        className="flex-1" 
        showsVerticalScrollIndicator={false}
      >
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
              {rejectedItems.length > 0 && ` ${rejectedItems.length} פריטים נשארו בצד.`}
            </Text>
          </View>
        </View>

        {/* Selected Items Section - Draggable */}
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
            <ScrollView 
              horizontal 
              showsHorizontalScrollIndicator={false}
              scrollEnabled={!draggingId}
            >
              <View className="flex-row">
                {selectedItems.map((item, index) => (
                  <DraggableItem key={item.id} item={item} index={index} />
                ))}
              </View>
            </ScrollView>
          ) : (
            <View className="bg-surface rounded-xl p-6 items-center">
              <IconSymbol name="photo.fill" size={40} color={colors.muted} />
              <Text className="text-muted mt-2">לא נבחרו פריטים</Text>
            </View>
          )}
          
          <Text className="text-xs text-muted mt-2 text-center">
            גרור תמונה כדי לשנות את הסדר • לחץ להסרה • לחץ על "מעבר" לשינוי אפקט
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
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  <View className="flex-row">
                    {rejectedItems.map(renderRejectedItem)}
                  </View>
                </ScrollView>
                <Text className="text-xs text-muted mt-2 text-center">
                  לחץ על פריט כדי להוסיף אותו לסרטון
                </Text>
              </>
            )}
          </View>
        )}

        {/* Legend */}
        <View className="px-4 py-4 bg-surface mx-4 rounded-xl mb-6">
          <Text className="text-sm font-semibold text-foreground mb-3">מקרא</Text>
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

      {/* Transition Modal */}
      <TransitionModal />
    </ScreenContainer>
  );
}
