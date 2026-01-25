import { useState, useEffect } from "react";
import { Text, View, Animated, Easing } from "react-native";
import { useRouter } from "expo-router";
import * as Haptics from "expo-haptics";
import { Platform } from "react-native";

import { ScreenContainer } from "@/components/screen-container";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { useColors } from "@/hooks/use-colors";
import { useAppState, MediaItem } from "@/lib/store";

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
      { text: "מנתח חדות תמונות...", progress: 20 },
      { text: "מזהה חיוכים ופנים...", progress: 40 },
      { text: "מזהה פעילות מעניינת...", progress: 60 },
      { text: "מקבץ תמונות דומות...", progress: 80 },
      { text: "מסדר את התוצאות...", progress: 95 },
    ];

    let stepIndex = 0;

    const processMedia = async () => {
      // Simulate processing with delays
      for (const step of steps) {
        setCurrentStep(step.text);
        setProgress(step.progress);
        await new Promise((resolve) => setTimeout(resolve, 800));
        stepIndex++;
      }

      // Simulate AI filtering results
      const processedItems = simulateAIProcessing(mediaItems);
      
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

  // Simulate AI processing logic
  const simulateAIProcessing = (items: MediaItem[]): MediaItem[] => {
    // Assign random AI scores and filter results
    const processedItems = items.map((item, index) => {
      // Simulate blur detection (random for demo)
      const isBlurry = Math.random() < 0.15;
      
      // Simulate smile detection (random for demo)
      const hasSmile = Math.random() > 0.3;
      
      // Calculate AI score based on factors
      let aiScore = 50;
      if (!isBlurry) aiScore += 25;
      if (hasSmile) aiScore += 25;
      if (item.type === "video") aiScore += 10;
      
      // Add some randomness
      aiScore += Math.floor(Math.random() * 20) - 10;
      aiScore = Math.max(0, Math.min(100, aiScore));

      // Assign similarity groups (simple simulation)
      const similarityGroup = `group_${Math.floor(index / 4)}`;

      return {
        ...item,
        aiScore,
        isBlurry,
        hasSmile,
        similarityGroup,
        // Select items with good scores
        selected: aiScore >= 50 && !isBlurry,
      };
    });

    // Apply similarity grouping rule: max 3 similar images
    const groupCounts: Record<string, number> = {};
    return processedItems.map((item) => {
      if (item.type === "video") return item; // Videos don't count for similarity
      
      const group = item.similarityGroup || "default";
      groupCounts[group] = (groupCounts[group] || 0) + 1;
      
      if (groupCounts[group] > 3 && item.selected) {
        return { ...item, selected: false };
      }
      return item;
    });
  };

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
          <Text className="text-sm text-muted">מסנן תמונות מטושטשות</Text>
        </View>
        <View className="flex-row items-center gap-3 mb-3">
          <IconSymbol name="checkmark.circle.fill" size={20} color={colors.success} />
          <Text className="text-sm text-muted">מזהה חיוכים ופעילות</Text>
        </View>
        <View className="flex-row items-center gap-3">
          <IconSymbol name="checkmark.circle.fill" size={20} color={colors.success} />
          <Text className="text-sm text-muted">מגביל תמונות דומות ל-3</Text>
        </View>
      </View>
    </ScreenContainer>
  );
}
