import { useState, useEffect, useCallback } from "react";
import {
  Text,
  View,
  TouchableOpacity,
  FlatList,
  ActivityIndicator,
  Platform,
  Alert,
} from "react-native";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import * as MediaLibrary from "expo-media-library";
import * as ImagePicker from "expo-image-picker";
import * as Haptics from "expo-haptics";

import { ScreenContainer } from "@/components/screen-container";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { useColors } from "@/hooks/use-colors";
import { useAppState, MediaItem, generateId } from "@/lib/store";

interface GalleryAsset {
  id: string;
  uri: string;
  mediaType: "photo" | "video";
  duration: number;
  width: number;
  height: number;
  creationTime: number;
  selected: boolean;
  localUri?: string;
}

export default function MediaSelectScreen() {
  const router = useRouter();
  const colors = useColors();
  const { state, dispatch } = useAppState();
  
  const [assets, setAssets] = useState<GalleryAsset[]>([]);
  const [loading, setLoading] = useState(true);
  const [hasNextPage, setHasNextPage] = useState(true);
  const [endCursor, setEndCursor] = useState<string | undefined>(undefined);
  const [permissionStatus, setPermissionStatus] = useState<string | null>(null);
  const [isWeb, setIsWeb] = useState(false);

  useEffect(() => {
    setIsWeb(Platform.OS === "web");
  }, []);

  const requestPermission = async () => {
    try {
      if (Platform.OS === "web") {
        // On web, we use ImagePicker which handles its own permissions
        setPermissionStatus("granted");
        setLoading(false);
        return true;
      }
      
      const { status } = await MediaLibrary.requestPermissionsAsync();
      setPermissionStatus(status);
      return status === "granted";
    } catch (error) {
      console.error("Permission error:", error);
      setPermissionStatus("denied");
      setLoading(false);
      return false;
    }
  };

  const loadAssets = useCallback(async (after?: string) => {
    if (Platform.OS === "web") {
      // On web, we don't load assets from MediaLibrary
      setLoading(false);
      return;
    }

    if (!hasNextPage && after) return;

    try {
      const result = await MediaLibrary.getAssetsAsync({
        first: 50,
        after,
        mediaType: ["photo", "video"],
        sortBy: [MediaLibrary.SortBy.creationTime],
      });

      const newAssets: GalleryAsset[] = await Promise.all(
        result.assets.map(async (asset) => {
          // Get localUri for iOS ph:// URIs
          let localUri = asset.uri;
          if (Platform.OS === "ios" && asset.uri.startsWith("ph://")) {
            try {
              const assetInfo = await MediaLibrary.getAssetInfoAsync(asset.id);
              localUri = assetInfo.localUri || asset.uri;
            } catch (e) {
              console.warn("Failed to get localUri:", e);
            }
          }

          return {
            id: asset.id,
            uri: asset.uri,
            localUri,
            mediaType: asset.mediaType === "video" ? "video" : "photo",
            duration: asset.duration,
            width: asset.width,
            height: asset.height,
            creationTime: asset.creationTime,
            selected: false,
          };
        })
      );

      if (after) {
        setAssets((prev) => [...prev, ...newAssets]);
      } else {
        setAssets(newAssets);
      }

      setEndCursor(result.endCursor);
      setHasNextPage(result.hasNextPage);
    } catch (error) {
      console.error("Failed to load assets:", error);
      Alert.alert("שגיאה", "לא הצלחנו לטעון את הגלריה. נסה שוב.");
    } finally {
      setLoading(false);
    }
  }, [hasNextPage]);

  useEffect(() => {
    async function init() {
      const granted = await requestPermission();
      if (granted && Platform.OS !== "web") {
        await loadAssets();
      }
    }
    init();
  }, []);

  // Web: Use ImagePicker to select files
  const handlePickImages = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images", "videos"],
        allowsMultipleSelection: true,
        quality: 1,
      });

      if (!result.canceled && result.assets) {
        const newAssets: GalleryAsset[] = result.assets.map((asset) => ({
          id: generateId(),
          uri: asset.uri,
          localUri: asset.uri,
          mediaType: asset.type === "video" ? "video" : "photo",
          duration: asset.duration || 0,
          width: asset.width || 0,
          height: asset.height || 0,
          creationTime: Date.now(),
          selected: true,
        }));

        setAssets((prev) => [...prev, ...newAssets]);
      }
    } catch (error) {
      console.error("ImagePicker error:", error);
      Alert.alert("שגיאה", "לא הצלחנו לפתוח את בוחר התמונות. נסה שוב.");
    }
  };

  const toggleSelection = (assetId: string) => {
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
    setAssets((prev) =>
      prev.map((asset) =>
        asset.id === assetId ? { ...asset, selected: !asset.selected } : asset
      )
    );
  };

  const selectedCount = assets.filter((a) => a.selected).length;

  const handleContinue = async () => {
    if (selectedCount === 0) return;

    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }

    const selectedAssets = assets.filter((a) => a.selected);
    
    // Convert to MediaItem format
    const mediaItems: MediaItem[] = selectedAssets.map((asset) => ({
      id: generateId(),
      uri: asset.uri,
      localUri: asset.localUri || asset.uri,
      type: asset.mediaType === "video" ? "video" : "image",
      duration: asset.duration,
      width: asset.width,
      height: asset.height,
      creationTime: asset.creationTime,
      selected: true,
    }));

    dispatch({ type: "ADD_MEDIA_ITEMS", items: mediaItems });
    router.push("/ai-processing" as any);
  };

  const handleBack = () => {
    router.back();
  };

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  const renderAsset = ({ item }: { item: GalleryAsset }) => (
    <TouchableOpacity
      onPress={() => toggleSelection(item.id)}
      className="flex-1 m-0.5 aspect-square"
      activeOpacity={0.8}
    >
      <Image
        source={{ uri: item.localUri || item.uri }}
        style={{ width: "100%", height: "100%", borderRadius: 4 }}
        contentFit="cover"
      />
      
      {/* Video duration badge */}
      {item.mediaType === "video" && item.duration > 0 && (
        <View className="absolute bottom-1 left-1 bg-black/70 px-1.5 py-0.5 rounded">
          <Text className="text-white text-xs font-medium">
            {formatDuration(item.duration)}
          </Text>
        </View>
      )}

      {/* Selection indicator */}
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
    </TouchableOpacity>
  );

  if (loading) {
    return (
      <ScreenContainer className="items-center justify-center">
        <ActivityIndicator size="large" color={colors.primary} />
        <Text className="text-muted mt-4">טוען גלריה...</Text>
      </ScreenContainer>
    );
  }

  // Web or no permission: Show upload button
  if (isWeb || permissionStatus !== "granted") {
    return (
      <ScreenContainer edges={["top", "left", "right"]}>
        {/* Header */}
        <View className="flex-row items-center justify-between px-4 py-3 border-b border-border">
          <TouchableOpacity onPress={handleBack} className="p-2">
            <IconSymbol name="arrow.left" size={24} color={colors.foreground} />
          </TouchableOpacity>
          
          <Text className="text-lg font-semibold text-foreground">
            {state.currentProject?.title || "בחר מדיה"}
          </Text>

          <TouchableOpacity
            onPress={handleContinue}
            disabled={selectedCount === 0}
            className={`px-4 py-2 rounded-full ${
              selectedCount > 0 ? "bg-primary" : "bg-muted/30"
            }`}
          >
            <Text
              className={`font-semibold ${
                selectedCount > 0 ? "text-white" : "text-muted"
              }`}
            >
              המשך
            </Text>
          </TouchableOpacity>
        </View>

        {/* Upload Area */}
        <View className="flex-1 px-4 py-6">
          {/* Upload Button */}
          <TouchableOpacity
            onPress={handlePickImages}
            className="bg-surface border-2 border-dashed border-border rounded-2xl p-8 items-center justify-center mb-6"
            activeOpacity={0.7}
          >
            <IconSymbol name="plus.circle.fill" size={48} color={colors.primary} />
            <Text className="text-lg font-semibold text-foreground mt-4">
              בחר תמונות וסרטונים
            </Text>
            <Text className="text-sm text-muted mt-2 text-center">
              לחץ כאן כדי לבחור קבצים מהמכשיר שלך
            </Text>
          </TouchableOpacity>

          {/* Selected Assets Grid */}
          {assets.length > 0 && (
            <>
              <Text className="text-base font-semibold text-foreground mb-3">
                נבחרו {selectedCount} מתוך {assets.length}
              </Text>
              <FlatList
                data={assets}
                renderItem={renderAsset}
                keyExtractor={(item) => item.id}
                numColumns={3}
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{ paddingBottom: 100 }}
              />
            </>
          )}
        </View>

        {/* Bottom Bar */}
        {selectedCount > 0 && (
          <View className="px-4 py-3 border-t border-border bg-surface">
            <TouchableOpacity
              onPress={handleContinue}
              className="bg-primary rounded-xl py-4 flex-row items-center justify-center gap-2"
              activeOpacity={0.8}
            >
              <Text className="text-white font-bold text-lg">
                המשך עם {selectedCount} פריטים
              </Text>
              <IconSymbol name="chevron.right" size={20} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
        )}
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer edges={["top", "left", "right"]}>
      {/* Header */}
      <View className="flex-row items-center justify-between px-4 py-3 border-b border-border">
        <TouchableOpacity onPress={handleBack} className="p-2">
          <IconSymbol name="arrow.left" size={24} color={colors.foreground} />
        </TouchableOpacity>
        
        <View className="items-center">
          <Text className="text-lg font-semibold text-foreground">
            {state.currentProject?.title || "בחר מדיה"}
          </Text>
          {selectedCount > 0 && (
            <Text className="text-sm text-primary">
              {selectedCount} נבחרו
            </Text>
          )}
        </View>

        <TouchableOpacity
          onPress={handleContinue}
          disabled={selectedCount === 0}
          className={`px-4 py-2 rounded-full ${
            selectedCount > 0 ? "bg-primary" : "bg-muted/30"
          }`}
        >
          <Text
            className={`font-semibold ${
              selectedCount > 0 ? "text-white" : "text-muted"
            }`}
          >
            המשך
          </Text>
        </TouchableOpacity>
      </View>

      {/* Gallery Grid */}
      <FlatList
        data={assets}
        renderItem={renderAsset}
        keyExtractor={(item) => item.id}
        numColumns={3}
        showsVerticalScrollIndicator={false}
        onEndReached={() => loadAssets(endCursor)}
        onEndReachedThreshold={0.5}
        contentContainerStyle={{ padding: 2 }}
        ListEmptyComponent={
          <View className="flex-1 items-center justify-center py-20">
            <IconSymbol name="photo.fill" size={64} color={colors.muted} />
            <Text className="text-lg text-muted mt-4">אין תמונות או סרטונים</Text>
          </View>
        }
      />

      {/* Bottom Bar */}
      {selectedCount > 0 && (
        <View className="px-4 py-3 border-t border-border bg-surface">
          <TouchableOpacity
            onPress={handleContinue}
            className="bg-primary rounded-xl py-4 flex-row items-center justify-center gap-2"
            activeOpacity={0.8}
          >
            <Text className="text-white font-bold text-lg">
              המשך עם {selectedCount} פריטים
            </Text>
            <IconSymbol name="chevron.right" size={20} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
      )}
    </ScreenContainer>
  );
}
