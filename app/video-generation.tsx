import { useState, useEffect, useRef } from "react";
import { Text, View, Animated, Easing, Platform, Alert } from "react-native";
import { useRouter } from "expo-router";
import * as Haptics from "expo-haptics";
import * as FileSystem from "expo-file-system/legacy";

import { ScreenContainer } from "@/components/screen-container";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { useColors } from "@/hooks/use-colors";
import { useAppState } from "@/lib/store";
import { trpc } from "@/lib/trpc";

// Business logo URL (transparent version)
const BUSINESS_LOGO_URL = "https://files.manuscdn.com/user_upload_by_module/session_file/310519663308034748/EaenPHfkFbFkJSIr.png";

export default function VideoGenerationScreen() {
  const router = useRouter();
  const colors = useColors();
  const { state, dispatch } = useAppState();
  
  const [progress, setProgress] = useState(0);
  const [currentStep, setCurrentStep] = useState("מכין קבצים...");
  const [error, setError] = useState<string | null>(null);
  const [pulseAnim] = useState(new Animated.Value(1));
  const isGenerating = useRef(false);

  // tRPC mutation for video generation
  const generateMutation = trpc.video.generate.useMutation();
  const uploadMutation = trpc.video.uploadMedia.useMutation();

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

  // Convert local file to base64
  const fileToBase64 = async (uri: string): Promise<string> => {
    try {
      if (Platform.OS === "web") {
        // On web, fetch the blob and convert
        const response = await fetch(uri);
        const blob = await response.blob();
        return new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onloadend = () => {
            const base64 = (reader.result as string).split(",")[1];
            resolve(base64);
          };
          reader.onerror = reject;
          reader.readAsDataURL(blob);
        });
      } else {
        // On native, use FileSystem
        const base64 = await FileSystem.readAsStringAsync(uri, {
          encoding: FileSystem.EncodingType.Base64,
        });
        return base64;
      }
    } catch (err) {
      console.error("Error converting file to base64:", err);
      throw err;
    }
  };

  // Upload a single media file
  const uploadMediaFile = async (
    uri: string,
    type: "image" | "video"
  ): Promise<string> => {
    const base64 = await fileToBase64(uri);
    const ext = type === "video" ? "mp4" : "jpg";
    const mimeType = type === "video" ? "video/mp4" : "image/jpeg";
    const fileName = `media_${Date.now()}.${ext}`;

    const result = await uploadMutation.mutateAsync({
      fileName,
      fileData: base64,
      mimeType,
    });

    return result.url;
  };

  // Main video generation
  useEffect(() => {
    if (isGenerating.current) return;
    isGenerating.current = true;

    const selectedItems = state.currentProject?.mediaItems.filter((m) => m.selected) || [];
    
    if (selectedItems.length === 0) {
      router.back();
      return;
    }

    const generateVideo = async () => {
      try {
        // Step 1: Upload media files
        setCurrentStep("מעלה קבצים לשרת...");
        setProgress(5);

        const uploadedItems: { uri: string; type: "image" | "video"; duration?: number }[] = [];
        
        for (let i = 0; i < selectedItems.length; i++) {
          const item = selectedItems[i];
          setCurrentStep(`מעלה קובץ ${i + 1} מתוך ${selectedItems.length}...`);
          setProgress(5 + Math.floor((i / selectedItems.length) * 30));

          try {
            const sourceUri = item.localUri || item.uri;
            const uploadedUrl = await uploadMediaFile(sourceUri, item.type);
            uploadedItems.push({
              uri: uploadedUrl,
              type: item.type,
              duration: item.duration,
            });
          } catch (uploadErr) {
            console.error("Upload error for item:", item.id, uploadErr);
            // Continue with other items
          }
        }

        if (uploadedItems.length === 0) {
          throw new Error("לא הצלחנו להעלות אף קובץ");
        }

        // Step 2: Generate video on server
        setCurrentStep("יוצר פתיח עם לוגו...");
        setProgress(40);

        // Simulate progress while waiting for server
        const progressInterval = setInterval(() => {
          setProgress((prev) => {
            if (prev < 90) return prev + 2;
            return prev;
          });
        }, 1000);

        const steps = [
          "מעבד תמונות לפורמט אנכי...",
          "מאיץ סרטונים פי 10...",
          "מוסיף מעברים...",
          "מוסיף סימן מים...",
          "משלב מוזיקה...",
          "יוצר סגיר...",
        ];

        let stepIndex = 0;
        const stepInterval = setInterval(() => {
          if (stepIndex < steps.length) {
            setCurrentStep(steps[stepIndex]);
            stepIndex++;
          }
        }, 2000);

        // Get music URL if selected
        let musicUrl: string | undefined;
        if (state.currentProject?.selectedMusic) {
          // For now, we'll skip music as we need to upload it first
          // In a full implementation, music files would be pre-uploaded
        }

        const result = await generateMutation.mutateAsync({
          title: state.currentProject?.title || "סרטון היילייטס",
          mediaItems: uploadedItems,
          logoUrl: BUSINESS_LOGO_URL,
          musicUrl,
          maxDuration: 60,
        });

        clearInterval(progressInterval);
        clearInterval(stepInterval);

        if (result.success && result.videoUrl) {
          dispatch({
            type: "UPDATE_CURRENT_PROJECT",
            updates: {
              status: "completed",
              outputUri: result.videoUrl,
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
        } else {
          throw new Error("Video generation failed");
        }
      } catch (err) {
        console.error("Video generation error:", err);
        setError(err instanceof Error ? err.message : "שגיאה ביצירת הסרטון");
        
        if (Platform.OS !== "web") {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        }

        Alert.alert(
          "שגיאה",
          "לא הצלחנו ליצור את הסרטון. נסה שוב מאוחר יותר.",
          [
            {
              text: "חזור",
              onPress: () => router.back(),
            },
          ]
        );
      }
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

      {/* Error Message */}
      {error && (
        <Text className="text-error mt-2 text-center">
          {error}
        </Text>
      )}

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
