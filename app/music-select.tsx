import { useState } from "react";
import {
  Text,
  View,
  TouchableOpacity,
  FlatList,
  Platform,
} from "react-native";
import { useRouter } from "expo-router";
import * as Haptics from "expo-haptics";

import { ScreenContainer } from "@/components/screen-container";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { useColors } from "@/hooks/use-colors";
import { useAppState } from "@/lib/store";

// Built-in music library (simulated)
const MUSIC_LIBRARY = [
  {
    id: "upbeat_1",
    name: "אנרגיה חיובית",
    artist: "מוזיקה מובנית",
    duration: 120,
    category: "אנרגטי",
  },
  {
    id: "upbeat_2",
    name: "קצב שמח",
    artist: "מוזיקה מובנית",
    duration: 90,
    category: "אנרגטי",
  },
  {
    id: "chill_1",
    name: "רגיעה",
    artist: "מוזיקה מובנית",
    duration: 150,
    category: "רגוע",
  },
  {
    id: "chill_2",
    name: "שקיעה",
    artist: "מוזיקה מובנית",
    duration: 180,
    category: "רגוע",
  },
  {
    id: "epic_1",
    name: "רגע גדול",
    artist: "מוזיקה מובנית",
    duration: 100,
    category: "אפי",
  },
  {
    id: "epic_2",
    name: "ניצחון",
    artist: "מוזיקה מובנית",
    duration: 110,
    category: "אפי",
  },
  {
    id: "fun_1",
    name: "כיף וצחוק",
    artist: "מוזיקה מובנית",
    duration: 95,
    category: "משעשע",
  },
  {
    id: "fun_2",
    name: "חגיגה",
    artist: "מוזיקה מובנית",
    duration: 105,
    category: "משעשע",
  },
];

const CATEGORIES = ["הכל", "אנרגטי", "רגוע", "אפי", "משעשע"];

export default function MusicSelectScreen() {
  const router = useRouter();
  const colors = useColors();
  const { state, dispatch } = useAppState();
  
  const [selectedMusic, setSelectedMusic] = useState<string | null>(
    state.currentProject?.selectedMusic || null
  );
  const [selectedCategory, setSelectedCategory] = useState("הכל");
  const [playingId, setPlayingId] = useState<string | null>(null);

  const filteredMusic =
    selectedCategory === "הכל"
      ? MUSIC_LIBRARY
      : MUSIC_LIBRARY.filter((m) => m.category === selectedCategory);

  const handleSelectMusic = (musicId: string) => {
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
    setSelectedMusic(musicId);
  };

  const handlePlayPreview = (musicId: string) => {
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
    // Toggle play/pause
    setPlayingId(playingId === musicId ? null : musicId);
    // In a real app, this would play/pause the audio
  };

  const handleContinue = () => {
    if (!selectedMusic) return;

    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }

    dispatch({
      type: "UPDATE_CURRENT_PROJECT",
      updates: { selectedMusic },
    });

    router.push("/video-generation" as any);
  };

  const handleBack = () => {
    router.back();
  };

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  const renderMusicItem = ({ item }: { item: typeof MUSIC_LIBRARY[0] }) => {
    const isSelected = selectedMusic === item.id;
    const isPlaying = playingId === item.id;

    return (
      <TouchableOpacity
        onPress={() => handleSelectMusic(item.id)}
        className={`flex-row items-center p-4 rounded-xl mb-3 border-2 ${
          isSelected ? "border-primary bg-primary/10" : "border-border bg-surface"
        }`}
        activeOpacity={0.7}
      >
        {/* Play button */}
        <TouchableOpacity
          onPress={() => handlePlayPreview(item.id)}
          className={`w-12 h-12 rounded-full items-center justify-center mr-4 ${
            isPlaying ? "bg-primary" : "bg-muted/20"
          }`}
        >
          <IconSymbol
            name={isPlaying ? "checkmark.circle.fill" : "play.fill"}
            size={24}
            color={isPlaying ? "#FFFFFF" : colors.foreground}
          />
        </TouchableOpacity>

        {/* Music info */}
        <View className="flex-1">
          <Text className="text-base font-semibold text-foreground">
            {item.name}
          </Text>
          <Text className="text-sm text-muted">
            {item.artist} • {formatDuration(item.duration)}
          </Text>
        </View>

        {/* Selection indicator */}
        <View
          className={`w-6 h-6 rounded-full border-2 items-center justify-center ${
            isSelected ? "bg-primary border-primary" : "border-muted"
          }`}
        >
          {isSelected && (
            <IconSymbol name="checkmark.circle.fill" size={20} color="#FFFFFF" />
          )}
        </View>
      </TouchableOpacity>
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
          בחר מוזיקה
        </Text>

        <TouchableOpacity
          onPress={handleContinue}
          disabled={!selectedMusic}
          className={`px-4 py-2 rounded-full ${
            selectedMusic ? "bg-primary" : "bg-muted/30"
          }`}
        >
          <Text
            className={`font-semibold ${
              selectedMusic ? "text-white" : "text-muted"
            }`}
          >
            המשך
          </Text>
        </TouchableOpacity>
      </View>

      {/* Category Filter */}
      <View className="px-4 py-3">
        <FlatList
          data={CATEGORIES}
          horizontal
          showsHorizontalScrollIndicator={false}
          renderItem={({ item }) => (
            <TouchableOpacity
              onPress={() => setSelectedCategory(item)}
              className={`px-4 py-2 rounded-full mr-2 ${
                selectedCategory === item
                  ? "bg-primary"
                  : "bg-surface border border-border"
              }`}
            >
              <Text
                className={`font-medium ${
                  selectedCategory === item ? "text-white" : "text-foreground"
                }`}
              >
                {item}
              </Text>
            </TouchableOpacity>
          )}
          keyExtractor={(item) => item}
        />
      </View>

      {/* Music List */}
      <FlatList
        data={filteredMusic}
        renderItem={renderMusicItem}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ padding: 16 }}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <View className="items-center py-12">
            <IconSymbol name="music.note" size={48} color={colors.muted} />
            <Text className="text-muted mt-4">אין מוזיקה בקטגוריה זו</Text>
          </View>
        }
      />

      {/* Bottom Action */}
      <View className="px-4 py-3 border-t border-border bg-background">
        <TouchableOpacity
          onPress={handleContinue}
          disabled={!selectedMusic}
          className={`rounded-xl py-4 flex-row items-center justify-center gap-2 ${
            selectedMusic ? "bg-primary" : "bg-muted/30"
          }`}
          activeOpacity={0.8}
        >
          <IconSymbol
            name="video.fill"
            size={24}
            color={selectedMusic ? "#FFFFFF" : colors.muted}
          />
          <Text
            className={`font-bold text-lg ${
              selectedMusic ? "text-white" : "text-muted"
            }`}
          >
            צור סרטון
          </Text>
        </TouchableOpacity>
      </View>
    </ScreenContainer>
  );
}
