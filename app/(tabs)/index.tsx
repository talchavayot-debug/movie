import { useState } from "react";
import {
  ScrollView,
  Text,
  View,
  TouchableOpacity,
  TextInput,
  Modal,
  FlatList,
  Pressable,
} from "react-native";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import * as Haptics from "expo-haptics";
import { Platform } from "react-native";

import { ScreenContainer } from "@/components/screen-container";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { useColors } from "@/hooks/use-colors";
import { useAppState, createProject, Project } from "@/lib/store";

export default function HomeScreen() {
  const router = useRouter();
  const colors = useColors();
  const { state, dispatch } = useAppState();
  const [showNewProjectModal, setShowNewProjectModal] = useState(false);
  const [projectTitle, setProjectTitle] = useState("");

  const handleCreateProject = () => {
    if (!projectTitle.trim()) return;

    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }

    const newProject = createProject(projectTitle.trim());
    dispatch({ type: "ADD_PROJECT", project: newProject });
    dispatch({ type: "SET_CURRENT_PROJECT", project: newProject });
    setProjectTitle("");
    setShowNewProjectModal(false);
    router.push("/media-select");
  };

  const handleOpenProject = (project: Project) => {
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
    dispatch({ type: "SET_CURRENT_PROJECT", project });
    
    if (project.status === "completed" && project.outputUri) {
      router.push("/final-preview");
    } else if (project.mediaItems.length > 0) {
      router.push("/preview-edit");
    } else {
      router.push("/media-select");
    }
  };

  const handleDeleteProject = (projectId: string) => {
    if (Platform.OS !== "web") {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    }
    dispatch({ type: "DELETE_PROJECT", id: projectId });
  };

  const formatDate = (timestamp: number) => {
    return new Date(timestamp).toLocaleDateString("he-IL", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  };

  const renderProjectItem = ({ item }: { item: Project }) => (
    <TouchableOpacity
      onPress={() => handleOpenProject(item)}
      className="bg-surface rounded-2xl p-4 mb-3 border border-border"
      activeOpacity={0.7}
    >
      <View className="flex-row items-center justify-between">
        <View className="flex-1">
          <Text className="text-lg font-semibold text-foreground mb-1">
            {item.title}
          </Text>
          <Text className="text-sm text-muted">
            {formatDate(item.updatedAt)} • {item.mediaItems.length} פריטים
          </Text>
        </View>
        <View className="flex-row items-center gap-2">
          <View
            className={`px-3 py-1 rounded-full ${
              item.status === "completed"
                ? "bg-success/20"
                : item.status === "processing"
                ? "bg-warning/20"
                : "bg-muted/20"
            }`}
          >
            <Text
              className={`text-xs font-medium ${
                item.status === "completed"
                  ? "text-success"
                  : item.status === "processing"
                  ? "text-warning"
                  : "text-muted"
              }`}
            >
              {item.status === "completed"
                ? "הושלם"
                : item.status === "processing"
                ? "בעיבוד"
                : "טיוטה"}
            </Text>
          </View>
          <TouchableOpacity
            onPress={() => handleDeleteProject(item.id)}
            className="p-2"
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <IconSymbol name="trash.fill" size={20} color={colors.error} />
          </TouchableOpacity>
        </View>
      </View>
    </TouchableOpacity>
  );

  return (
    <ScreenContainer className="px-5">
      {/* Header */}
      <View className="flex-row items-center justify-between py-4">
        <View>
          <Text className="text-3xl font-bold text-foreground">היילייטס</Text>
          <Text className="text-base text-muted mt-1">
            צור סרטוני מזכרת מדהימים
          </Text>
        </View>
        <Image
          source={require("@/assets/images/icon.png")}
          style={{ width: 48, height: 48, borderRadius: 12 }}
        />
      </View>

      {/* Create New Button */}
      <TouchableOpacity
        onPress={() => setShowNewProjectModal(true)}
        className="bg-primary rounded-2xl p-5 mb-6 flex-row items-center justify-center gap-3"
        activeOpacity={0.8}
      >
        <IconSymbol name="plus.circle.fill" size={28} color="#FFFFFF" />
        <Text className="text-xl font-bold text-white">צור סרטון חדש</Text>
      </TouchableOpacity>

      {/* Recent Projects */}
      <View className="flex-1">
        <Text className="text-xl font-semibold text-foreground mb-4">
          פרויקטים אחרונים
        </Text>

        {state.projects.length === 0 ? (
          <View className="flex-1 items-center justify-center py-12">
            <IconSymbol name="folder.fill" size={64} color={colors.muted} />
            <Text className="text-lg text-muted mt-4 text-center">
              אין פרויקטים עדיין
            </Text>
            <Text className="text-sm text-muted mt-1 text-center">
              לחץ על "צור סרטון חדש" כדי להתחיל
            </Text>
          </View>
        ) : (
          <FlatList
            data={[...state.projects].sort((a, b) => b.updatedAt - a.updatedAt)}
            renderItem={renderProjectItem}
            keyExtractor={(item) => item.id}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingBottom: 20 }}
          />
        )}
      </View>

      {/* New Project Modal */}
      <Modal
        visible={showNewProjectModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowNewProjectModal(false)}
      >
        <Pressable
          className="flex-1 bg-black/50 items-center justify-center px-6"
          onPress={() => setShowNewProjectModal(false)}
        >
          <Pressable
            className="bg-background rounded-3xl p-6 w-full max-w-sm"
            onPress={(e) => e.stopPropagation()}
          >
            <Text className="text-2xl font-bold text-foreground text-center mb-2">
              פרויקט חדש
            </Text>
            <Text className="text-base text-muted text-center mb-6">
              הכנס שם לקבוצה או לאירוע
            </Text>

            <TextInput
              value={projectTitle}
              onChangeText={setProjectTitle}
              placeholder="לדוגמה: טיול שנתי 2026"
              placeholderTextColor={colors.muted}
              className="bg-surface border border-border rounded-xl px-4 py-4 text-lg text-foreground mb-6"
              autoFocus
              returnKeyType="done"
              onSubmitEditing={handleCreateProject}
            />

            <View className="flex-row gap-3">
              <TouchableOpacity
                onPress={() => setShowNewProjectModal(false)}
                className="flex-1 bg-surface border border-border rounded-xl py-4"
                activeOpacity={0.7}
              >
                <Text className="text-center text-foreground font-semibold">
                  ביטול
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleCreateProject}
                className={`flex-1 rounded-xl py-4 ${
                  projectTitle.trim() ? "bg-primary" : "bg-muted/30"
                }`}
                activeOpacity={0.7}
                disabled={!projectTitle.trim()}
              >
                <Text
                  className={`text-center font-semibold ${
                    projectTitle.trim() ? "text-white" : "text-muted"
                  }`}
                >
                  המשך
                </Text>
              </TouchableOpacity>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </ScreenContainer>
  );
}
