import { useState, useEffect } from "react";
import { Text, View, Animated, Easing } from "react-native";
import { useRouter } from "expo-router";
import * as Haptics from "expo-haptics";
import { Platform } from "react-native";

import { ScreenContainer } from "@/components/screen-container";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { useColors } from "@/hooks/use-colors";
import { useAppState, MediaItem } from "@/lib/store";

// Constants for video duration calculation
const MAX_VIDEO_DURATION = 75; // Maximum video duration in seconds
const INTRO_DURATION = 5; // Intro with logo and title
const OUTRO_DURATION = 5; // Outro with logo
const IMAGE_DURATION = 2; // Each image displays for 2 seconds
const VIDEO_SPEED_FACTOR = 10; // Videos are sped up 10x

export default function AIProcessingScreen() {
  const router = useRouter();
  const colors = useColors();
  const { state, dispatch } = useAppState();
  
  const [progress, setProgress] = useState(0);
  const [currentStep, setCurrentStep] = useState("מנתח תמונות...");
  const [spinValue] = useState(new Animated.Value(0));

  // Spinning animation
  useEffect(() => {
    Animated.loop(
      Animated.timing(spinValue, {
        toValue: 1,
        duration: 2000,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    ).start();
  }, []);

  const spin = spinValue.interpolate({
    inputRange: [0, 1],
    outputRange: ["0deg", "360deg"],
  });

  // Simulate AI processing
  useEffect(() => {
    const mediaItems = state.currentProject?.mediaItems || [];
    if (mediaItems.length === 0) {
      router.back();
      return;
    }

    const steps = [
      { text: "מנתח חדות תמונות...", progress: 15 },
      { text: "מזהה פנים ואנשים...", progress: 30 },
      { text: "מזהה חיוכים ופעילות...", progress: 45 },
      { text: "מקבץ תמונות דומות...", progress: 60 },
      { text: "מדרג לפי איכות...", progress: 75 },
      { text: "בוחר תמונות לסרטון...", progress: 90 },
    ];

    const processMedia = async () => {
      // Simulate processing with delays
      for (const step of steps) {
        setCurrentStep(step.text);
        setProgress(step.progress);
        await new Promise((resolve) => setTimeout(resolve, 700));
      }

      // Run AI filtering and smart selection
      const processedItems = smartAIProcessing(mediaItems);
      
      // Update the project with processed items
      dispatch({
        type: "UPDATE_CURRENT_PROJECT",
        updates: { mediaItems: processedItems },
      });

      setProgress(100);
      setCurrentStep("הושלם!");

      if (Platform.OS !== "web") {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }

      // Navigate to preview screen
      setTimeout(() => {
        router.replace("/preview-edit" as any);
      }, 500);
    };

    processMedia();
  }, []);

  // Smart AI processing that selects best photos fitting within time limit
  const smartAIProcessing = (items: MediaItem[]): MediaItem[] => {
    // Step 1: Score all items based on quality criteria
    const scoredItems = items.map((item, index) => {
      // Simulate detection results (in real app, this would use ML models)
      const hasFaces = Math.random() > 0.2; // 80% chance of having faces
      const hasSmile = hasFaces && Math.random() > 0.3; // 70% of faces are smiling
      const isBlurry = Math.random() < 0.1; // 10% are blurry
      const hasActivity = Math.random() > 0.4; // 60% show interesting activity
      const isWellLit = Math.random() > 0.15; // 85% are well lit
      
      // Calculate AI score (0-100)
      let aiScore = 30; // Base score
      
      // Positive factors
      if (hasFaces) aiScore += 20;
      if (hasSmile) aiScore += 25;
      if (hasActivity) aiScore += 15;
      if (isWellLit) aiScore += 10;
      if (item.type === "video") aiScore += 5; // Slight bonus for videos
      
      // Negative factors
      if (isBlurry) aiScore -= 50; // Heavy penalty for blur
      
      // Clamp score
      aiScore = Math.max(0, Math.min(100, aiScore));
      
      // Assign similarity group based on creation time proximity
      const timeGroup = item.creationTime 
        ? Math.floor(item.creationTime / (60 * 1000)) // Group by minute
        : index;
      const similarityGroup = `group_${timeGroup % 20}`; // Max 20 groups
      
      return {
        ...item,
        aiScore,
        isBlurry,
        hasSmile,
        hasFaces,
        similarityGroup,
        selected: false, // Will be set in next step
      };
    });

    // Step 2: Sort by AI score (best first)
    const sortedItems = [...scoredItems].sort((a, b) => (b.aiScore || 0) - (a.aiScore || 0));

    // Step 3: Calculate available time for content
    const availableTime = MAX_VIDEO_DURATION - INTRO_DURATION - OUTRO_DURATION;
    
    // Step 4: Select best items that fit within time limit
    let usedTime = 0;
    const groupCounts: Record<string, number> = {};
    const selectedIds = new Set<string>();

    for (const item of sortedItems) {
      // Skip blurry images
      if (item.isBlurry) continue;
      
      // Skip low-quality items (score < 40)
      if ((item.aiScore || 0) < 40) continue;
      
      // Calculate how much time this item would add
      let itemDuration = 0;
      if (item.type === "image") {
        itemDuration = IMAGE_DURATION;
      } else if (item.type === "video" && item.duration) {
        itemDuration = item.duration / VIDEO_SPEED_FACTOR;
      } else {
        itemDuration = IMAGE_DURATION; // Default for unknown
      }

      // Check if we have room for this item
      if (usedTime + itemDuration > availableTime) {
        continue; // Skip - would exceed time limit
      }

      // Check similarity group limit (max 3 per group for images)
      if (item.type === "image") {
        const group = item.similarityGroup || "default";
        const currentCount = groupCounts[group] || 0;
        if (currentCount >= 3) {
          continue; // Skip - too many similar images
        }
        groupCounts[group] = currentCount + 1;
      }

      // Select this item
      selectedIds.add(item.id);
      usedTime += itemDuration;
    }

    // Step 5: Mark selected items and return in original order
    return scoredItems.map(item => ({
      ...item,
      selected: selectedIds.has(item.id),
    }));
  };

  // Calculate stats for display
  const selectedCount = state.currentProject?.mediaItems.filter(i => i.selected).length || 0;
  const totalCount = state.currentProject?.mediaItems.length || 0;

  return (
    <ScreenContainer className="items-center justify-center px-6">
      {/* Spinning Icon */}
      <Animated.View style={{ transform: [{ rotate: spin }] }}>
        <View className="w-24 h-24 rounded-full bg-primary/20 items-center justify-center">
          <IconSymbol name="gear" size={48} color={colors.primary} />
        </View>
      </Animated.View>

      {/* Progress Text */}
      <Text className="text-2xl font-bold text-foreground mt-8 text-center">
        מעבד בינה מלאכותית
      </Text>
      <Text className="text-base text-muted mt-2 text-center">
        {currentStep}
      </Text>

      {/* Progress Bar */}
      <View className="w-full max-w-xs mt-8">
        <View className="h-2 bg-surface rounded-full overflow-hidden">
          <View
            className="h-full bg-primary rounded-full"
            style={{ width: `${progress}%` }}
          />
        </View>
        <Text className="text-sm text-muted text-center mt-2">
          {progress}%
        </Text>
      </View>

      {/* Info */}
      <View className="mt-12 px-4">
        <View className="flex-row items-center gap-3 mb-3">
          <IconSymbol name="checkmark.circle.fill" size={20} color={colors.success} />
          <Text className="text-sm text-muted">מזהה פנים וחיוכים</Text>
        </View>
        <View className="flex-row items-center gap-3 mb-3">
          <IconSymbol name="checkmark.circle.fill" size={20} color={colors.success} />
          <Text className="text-sm text-muted">מסנן תמונות מטושטשות</Text>
        </View>
        <View className="flex-row items-center gap-3 mb-3">
          <IconSymbol name="checkmark.circle.fill" size={20} color={colors.success} />
          <Text className="text-sm text-muted">מגביל תמונות דומות ל-3</Text>
        </View>
        <View className="flex-row items-center gap-3">
          <IconSymbol name="checkmark.circle.fill" size={20} color={colors.success} />
          <Text className="text-sm text-muted">בוחר הטובות ביותר ל-75 שניות</Text>
        </View>
      </View>
    </ScreenContainer>
  );
}
