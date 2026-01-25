import { useState, useEffect } from "react";
import { Text, View, Animated, Easing, Platform } from "react-native";
import { useRouter } from "expo-router";
import * as Haptics from "expo-haptics";

import { ScreenContainer } from "@/components/screen-container";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { useColors } from "@/hooks/use-colors";
import { useAppState } from "@/lib/store";

export default function VideoGenerationScreen() {
  const router = useRouter();
  const colors = useColors();
  const { state, dispatch } = useAppState();
  
  const [progress, setProgress] = useState(0);
  const [currentStep, setCurrentStep] = useState("מכין קבצים...");
  const [pulseAnim] = useState(new Animated.Value(1));

  // Pulse animation
  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.1,
          duration: 1000,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 1000,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    ).start();
  }, []);

  // Simulate video generation
  useEffect(() => {
    const selectedItems = state.currentProject?.mediaItems.filter((m) => m.selected) || [];
    
    if (selectedItems.length === 0) {
      router.back();
      return;
    }

    const steps = [
      { text: "מכין קבצים...", progress: 5 },
      { text: "יוצר פתיח עם לוגו...", progress: 15 },
      { text: "מעבד תמונות לפורמט אנכי...", progress: 25 },
      { text: "מאיץ סרטונים פי 10...", progress: 40 },
      { text: "מוסיף מעברים...", progress: 55 },
      { text: "מוסיף סימן מים...", progress: 70 },
      { text: "משלב מוזיקה...", progress: 85 },
      { text: "יוצר סגיר...", progress: 92 },
      { text: "מסיים עיבוד...", progress: 98 },
    ];

    const generateVideo = async () => {
      for (const step of steps) {
        setCurrentStep(step.text);
        setProgress(step.progress);
        // Vary the delay for more realistic feel
        await new Promise((resolve) => 
          setTimeout(resolve, 500 + Math.random() * 500)
        );
      }

      // Simulate final output
      const mockOutputUri = `file:///mock_output_${Date.now()}.mp4`;

      dispatch({
        type: "UPDATE_CURRENT_PROJECT",
        updates: {
          status: "completed",
          outputUri: mockOutputUri,
        },
      });

      setProgress(100);
      setCurrentStep("הסרטון מוכן!");

      if (Platform.OS !== "web") {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }

      // Navigate to final preview
      setTimeout(() => {
        router.replace("/final-preview" as any);
      }, 800);
    };

    generateVideo();
  }, []);

  const selectedCount = state.currentProject?.mediaItems.filter((m) => m.selected).length || 0;

  return (
    <ScreenContainer className="items-center justify-center px-6">
      {/* Animated Icon */}
      <Animated.View style={{ transform: [{ scale: pulseAnim }] }}>
        <View className="w-32 h-32 rounded-full bg-primary/20 items-center justify-center">
          <IconSymbol name="video.fill" size={56} color={colors.primary} />
        </View>
      </Animated.View>

      {/* Title */}
      <Text className="text-2xl font-bold text-foreground mt-8 text-center">
        יוצר את הסרטון שלך
      </Text>
      <Text className="text-base text-muted mt-2 text-center">
        {currentStep}
      </Text>

      {/* Progress Bar */}
      <View className="w-full max-w-xs mt-8">
        <View className="h-3 bg-surface rounded-full overflow-hidden">
          <View
            className="h-full bg-primary rounded-full transition-all"
            style={{ width: `${progress}%` }}
          />
        </View>
        <Text className="text-lg font-semibold text-foreground text-center mt-3">
          {progress}%
        </Text>
      </View>

      {/* Stats */}
      <View className="mt-12 bg-surface rounded-2xl p-6 w-full max-w-xs">
        <Text className="text-sm font-semibold text-foreground mb-4 text-center">
          פרטי הסרטון
        </Text>
        
        <View className="flex-row justify-between mb-3">
          <Text className="text-sm text-muted">פריטים נבחרים</Text>
          <Text className="text-sm font-medium text-foreground">{selectedCount}</Text>
        </View>
        
        <View className="flex-row justify-between mb-3">
          <Text className="text-sm text-muted">פורמט</Text>
          <Text className="text-sm font-medium text-foreground">9:16 (אנכי)</Text>
        </View>
        
        <View className="flex-row justify-between mb-3">
          <Text className="text-sm text-muted">איכות</Text>
          <Text className="text-sm font-medium text-foreground">1080p HD</Text>
        </View>
        
        <View className="flex-row justify-between">
          <Text className="text-sm text-muted">מוזיקה</Text>
          <Text className="text-sm font-medium text-foreground">
            {state.currentProject?.selectedMusic ? "נבחרה" : "ללא"}
          </Text>
        </View>
      </View>

      {/* Processing Steps */}
      <View className="mt-8 w-full max-w-xs">
        <View className="flex-row items-center gap-3 mb-2">
          <IconSymbol
            name={progress >= 15 ? "checkmark.circle.fill" : "clock.fill"}
            size={16}
            color={progress >= 15 ? colors.success : colors.muted}
          />
          <Text className={`text-sm ${progress >= 15 ? "text-success" : "text-muted"}`}>
            פתיח 5 שניות עם לוגו
          </Text>
        </View>
        
        <View className="flex-row items-center gap-3 mb-2">
          <IconSymbol
            name={progress >= 55 ? "checkmark.circle.fill" : "clock.fill"}
            size={16}
            color={progress >= 55 ? colors.success : colors.muted}
          />
          <Text className={`text-sm ${progress >= 55 ? "text-success" : "text-muted"}`}>
            מעברים חלקים בין קטעים
          </Text>
        </View>
        
        <View className="flex-row items-center gap-3 mb-2">
          <IconSymbol
            name={progress >= 70 ? "checkmark.circle.fill" : "clock.fill"}
            size={16}
            color={progress >= 70 ? colors.success : colors.muted}
          />
          <Text className={`text-sm ${progress >= 70 ? "text-success" : "text-muted"}`}>
            לוגו כסימן מים
          </Text>
        </View>
        
        <View className="flex-row items-center gap-3">
          <IconSymbol
            name={progress >= 92 ? "checkmark.circle.fill" : "clock.fill"}
            size={16}
            color={progress >= 92 ? colors.success : colors.muted}
          />
          <Text className={`text-sm ${progress >= 92 ? "text-success" : "text-muted"}`}>
            סגיר 5 שניות
          </Text>
        </View>
      </View>
    </ScreenContainer>
  );
}
