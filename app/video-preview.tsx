import { useState, useEffect, useRef, useMemo } from "react";
import {
  Text,
  View,
  TouchableOpacity,
  Dimensions,
  Platform,
} from "react-native";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import * as Haptics from "expo-haptics";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSequence,
  Easing,
  runOnJS,
  interpolate,
} from "react-native-reanimated";

import { ScreenContainer } from "@/components/screen-container";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { useColors } from "@/hooks/use-colors";
import { useAppState, MediaItem } from "@/lib/store";

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get("window");
const VIDEO_WIDTH = SCREEN_WIDTH - 32;
const VIDEO_HEIGHT = (VIDEO_WIDTH * 16) / 9;

const IMAGE_DURATION = 2000; // 2 seconds per image in ms
const INTRO_DURATION = 5000; // 5 seconds intro
const OUTRO_DURATION = 5000; // 5 seconds outro
const TRANSITION_DURATION = 500; // 0.5 second transition

// Transition types for simulation
const TRANSITIONS = ["fade", "slideLeft", "slideRight", "slideUp", "zoom"];

export default function VideoPreviewScreen() {
  const router = useRouter();
  const colors = useColors();
  const { state } = useAppState();
  
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentPhase, setCurrentPhase] = useState<"intro" | "content" | "outro">("intro");
  const [currentIndex, setCurrentIndex] = useState(0);
  const [currentTransition, setCurrentTransition] = useState("fade");
  const [progress, setProgress] = useState(0);
  
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const progressTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  
  // Animation values
  const opacity = useSharedValue(1);
  const translateX = useSharedValue(0);
  const translateY = useSharedValue(0);
  const scale = useSharedValue(1);
  
  const selectedItems = useMemo(
    () => (state.currentProject?.mediaItems || []).filter((item) => item.selected),
    [state.currentProject?.mediaItems]
  );
  
  const totalDuration = useMemo(() => {
    let duration = INTRO_DURATION + OUTRO_DURATION;
    selectedItems.forEach((item) => {
      if (item.type === "video") {
        duration += ((item.duration || 0) / 10) * 1000; // Videos are 10x speed
      } else {
        duration += IMAGE_DURATION;
      }
    });
    return duration;
  }, [selectedItems]);

  // Clean up timers on unmount
  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      if (progressTimerRef.current) clearInterval(progressTimerRef.current);
    };
  }, []);

  const getRandomTransition = () => {
    return TRANSITIONS[Math.floor(Math.random() * TRANSITIONS.length)];
  };

  const applyTransition = (type: string, entering: boolean) => {
    const duration = TRANSITION_DURATION;
    
    if (entering) {
      // Reset to starting position based on transition type
      switch (type) {
        case "fade":
          opacity.value = 0;
          opacity.value = withTiming(1, { duration });
          break;
        case "slideLeft":
          translateX.value = VIDEO_WIDTH;
          translateX.value = withTiming(0, { duration, easing: Easing.out(Easing.cubic) });
          break;
        case "slideRight":
          translateX.value = -VIDEO_WIDTH;
          translateX.value = withTiming(0, { duration, easing: Easing.out(Easing.cubic) });
          break;
        case "slideUp":
          translateY.value = VIDEO_HEIGHT;
          translateY.value = withTiming(0, { duration, easing: Easing.out(Easing.cubic) });
          break;
        case "zoom":
          scale.value = 0.5;
          opacity.value = 0;
          scale.value = withTiming(1, { duration });
          opacity.value = withTiming(1, { duration });
          break;
      }
    } else {
      // Animate out
      switch (type) {
        case "fade":
          opacity.value = withTiming(0, { duration });
          break;
        case "slideLeft":
          translateX.value = withTiming(-VIDEO_WIDTH, { duration, easing: Easing.in(Easing.cubic) });
          break;
        case "slideRight":
          translateX.value = withTiming(VIDEO_WIDTH, { duration, easing: Easing.in(Easing.cubic) });
          break;
        case "slideUp":
          translateY.value = withTiming(-VIDEO_HEIGHT, { duration, easing: Easing.in(Easing.cubic) });
          break;
        case "zoom":
          scale.value = withTiming(1.5, { duration });
          opacity.value = withTiming(0, { duration });
          break;
      }
    }
  };

  const resetAnimationValues = () => {
    opacity.value = 1;
    translateX.value = 0;
    translateY.value = 0;
    scale.value = 1;
  };

  const playPreview = () => {
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }
    
    setIsPlaying(true);
    setCurrentPhase("intro");
    setCurrentIndex(0);
    setProgress(0);
    resetAnimationValues();
    
    // Start progress timer
    const startTime = Date.now();
    progressTimerRef.current = setInterval(() => {
      const elapsed = Date.now() - startTime;
      setProgress(Math.min(1, elapsed / totalDuration));
    }, 100);
    
    // Start with intro
    applyTransition("fade", true);
    
    timerRef.current = setTimeout(() => {
      // Move to content
      if (selectedItems.length > 0) {
        setCurrentPhase("content");
        setCurrentIndex(0);
        const transition = getRandomTransition();
        setCurrentTransition(transition);
        applyTransition(transition, true);
        playNextContent(0);
      } else {
        // No content, go to outro
        playOutro();
      }
    }, INTRO_DURATION);
  };

  const playNextContent = (index: number) => {
    if (index >= selectedItems.length) {
      // Done with content, play outro
      playOutro();
      return;
    }
    
    const item = selectedItems[index];
    const duration = item.type === "video" 
      ? ((item.duration || 0) / 10) * 1000 
      : IMAGE_DURATION;
    
    timerRef.current = setTimeout(() => {
      // Transition out current
      applyTransition(currentTransition, false);
      
      setTimeout(() => {
        const nextIndex = index + 1;
        if (nextIndex < selectedItems.length) {
          setCurrentIndex(nextIndex);
          const newTransition = getRandomTransition();
          setCurrentTransition(newTransition);
          resetAnimationValues();
          applyTransition(newTransition, true);
          playNextContent(nextIndex);
        } else {
          playOutro();
        }
      }, TRANSITION_DURATION);
    }, duration - TRANSITION_DURATION);
  };

  const playOutro = () => {
    setCurrentPhase("outro");
    resetAnimationValues();
    applyTransition("fade", true);
    
    timerRef.current = setTimeout(() => {
      // Preview complete
      stopPreview();
    }, OUTRO_DURATION);
  };

  const stopPreview = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    if (progressTimerRef.current) clearInterval(progressTimerRef.current);
    
    setIsPlaying(false);
    setCurrentPhase("intro");
    setCurrentIndex(0);
    setProgress(0);
    resetAnimationValues();
  };

  const handleBack = () => {
    stopPreview();
    router.back();
  };

  const handleContinue = () => {
    stopPreview();
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }
    router.push("/video-generation" as any);
  };

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [
      { translateX: translateX.value },
      { translateY: translateY.value },
      { scale: scale.value },
    ],
  }));

  const formatTime = (ms: number) => {
    const seconds = Math.floor(ms / 1000);
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  const renderContent = () => {
    if (currentPhase === "intro") {
      return (
        <Animated.View 
          style={animatedStyle}
          className="flex-1 items-center justify-center bg-white"
        >
          <Image
            source={require("@/assets/images/business-logo.png")}
            style={{ width: VIDEO_WIDTH * 0.6, height: VIDEO_WIDTH * 0.6 }}
            contentFit="contain"
          />
          <Text className="text-2xl font-bold text-gray-800 mt-4 text-center">
            {state.currentProject?.title || "הסרטון שלי"}
          </Text>
        </Animated.View>
      );
    }
    
    if (currentPhase === "content" && selectedItems[currentIndex]) {
      const item = selectedItems[currentIndex];
      return (
        <Animated.View style={[animatedStyle, { flex: 1 }]}>
          <Image
            source={{ uri: item.localUri || item.uri }}
            style={{ width: "100%", height: "100%" }}
            contentFit="cover"
          />
          {/* Watermark */}
          <View className="absolute bottom-4 right-4 opacity-50">
            <Image
              source={require("@/assets/images/business-logo.png")}
              style={{ width: 60, height: 60 }}
              contentFit="contain"
            />
          </View>
        </Animated.View>
      );
    }
    
    if (currentPhase === "outro") {
      return (
        <Animated.View 
          style={animatedStyle}
          className="flex-1 items-center justify-center bg-white"
        >
          <Image
            source={require("@/assets/images/business-logo.png")}
            style={{ width: VIDEO_WIDTH * 0.5, height: VIDEO_WIDTH * 0.5 }}
            contentFit="contain"
          />
        </Animated.View>
      );
    }
    
    return null;
  };

  return (
    <ScreenContainer edges={["top", "left", "right"]}>
      {/* Header */}
      <View className="flex-row items-center justify-between px-4 py-3 border-b border-border">
        <TouchableOpacity onPress={handleBack} className="p-2">
          <IconSymbol name="arrow.left" size={24} color={colors.foreground} />
        </TouchableOpacity>
        
        <Text className="text-lg font-semibold text-foreground">
          תצוגה מקדימה
        </Text>

        <TouchableOpacity
          onPress={handleContinue}
          className="px-4 py-2 rounded-full bg-primary"
        >
          <Text className="text-white font-semibold">צור סרטון</Text>
        </TouchableOpacity>
      </View>

      <View className="flex-1 items-center justify-center px-4">
        {/* Video Preview Container */}
        <View 
          className="rounded-2xl overflow-hidden bg-black"
          style={{ width: VIDEO_WIDTH, height: VIDEO_HEIGHT }}
        >
          {isPlaying ? (
            renderContent()
          ) : (
            <View className="flex-1 items-center justify-center">
              <Image
                source={require("@/assets/images/business-logo.png")}
                style={{ width: VIDEO_WIDTH * 0.4, height: VIDEO_WIDTH * 0.4 }}
                contentFit="contain"
              />
              <Text className="text-white text-lg mt-4">
                {state.currentProject?.title || "הסרטון שלי"}
              </Text>
              <Text className="text-white/60 text-sm mt-2">
                {selectedItems.length} פריטים • {formatTime(totalDuration)}
              </Text>
            </View>
          )}
        </View>

        {/* Progress Bar */}
        {isPlaying && (
          <View className="w-full mt-4">
            <View className="h-1 bg-muted/30 rounded-full overflow-hidden">
              <View 
                className="h-full bg-primary rounded-full"
                style={{ width: `${progress * 100}%` }}
              />
            </View>
            <View className="flex-row justify-between mt-1">
              <Text className="text-xs text-muted">
                {formatTime(progress * totalDuration)}
              </Text>
              <Text className="text-xs text-muted">
                {formatTime(totalDuration)}
              </Text>
            </View>
          </View>
        )}

        {/* Phase Indicator */}
        {isPlaying && (
          <View className="flex-row items-center gap-2 mt-4">
            <View className={`px-3 py-1 rounded-full ${currentPhase === "intro" ? "bg-primary" : "bg-muted/30"}`}>
              <Text className={`text-xs ${currentPhase === "intro" ? "text-white" : "text-muted"}`}>
                פתיח
              </Text>
            </View>
            <View className={`px-3 py-1 rounded-full ${currentPhase === "content" ? "bg-primary" : "bg-muted/30"}`}>
              <Text className={`text-xs ${currentPhase === "content" ? "text-white" : "text-muted"}`}>
                תוכן ({currentIndex + 1}/{selectedItems.length})
              </Text>
            </View>
            <View className={`px-3 py-1 rounded-full ${currentPhase === "outro" ? "bg-primary" : "bg-muted/30"}`}>
              <Text className={`text-xs ${currentPhase === "outro" ? "text-white" : "text-muted"}`}>
                סגיר
              </Text>
            </View>
          </View>
        )}

        {/* Play/Stop Button */}
        <TouchableOpacity
          onPress={isPlaying ? stopPreview : playPreview}
          className={`mt-6 w-16 h-16 rounded-full items-center justify-center ${
            isPlaying ? "bg-error" : "bg-primary"
          }`}
          activeOpacity={0.8}
        >
          <IconSymbol
            name={isPlaying ? "stop.fill" : "play.fill"}
            size={32}
            color="#FFFFFF"
          />
        </TouchableOpacity>
        
        <Text className="text-muted text-sm mt-2">
          {isPlaying ? "לחץ לעצירה" : "לחץ להפעלה"}
        </Text>

        {/* Info */}
        <View className="bg-surface rounded-xl p-4 mt-6 w-full">
          <Text className="text-sm text-muted text-center">
            זוהי סימולציה של הסרטון הסופי. המעברים והאפקטים בסרטון האמיתי יהיו מגוונים יותר.
          </Text>
        </View>
      </View>

      {/* Bottom Action */}
      <View className="px-4 py-3 border-t border-border bg-background">
        <TouchableOpacity
          onPress={handleContinue}
          className="rounded-xl py-4 flex-row items-center justify-center gap-2 bg-primary"
          activeOpacity={0.8}
        >
          <IconSymbol name="checkmark.circle.fill" size={24} color="#FFFFFF" />
          <Text className="font-bold text-lg text-white">
            מרוצה? צור את הסרטון
          </Text>
        </TouchableOpacity>
      </View>
    </ScreenContainer>
  );
}
