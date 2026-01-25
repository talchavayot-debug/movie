import { describe, it, expect } from "vitest";
import {
  appReducer,
  initialAppState,
  createProject,
  generateId,
  MediaItem,
  Project,
  AppState,
} from "./store";

describe("Store", () => {
  describe("generateId", () => {
    it("should generate unique IDs", () => {
      const id1 = generateId();
      const id2 = generateId();
      expect(id1).not.toBe(id2);
      expect(typeof id1).toBe("string");
      expect(id1.length).toBeGreaterThan(0);
    });
  });

  describe("createProject", () => {
    it("should create a project with correct initial values", () => {
      const title = "Test Project";
      const project = createProject(title);

      expect(project.title).toBe(title);
      expect(project.id).toBeDefined();
      expect(project.status).toBe("draft");
      expect(project.mediaItems).toEqual([]);
      expect(project.createdAt).toBeDefined();
      expect(project.updatedAt).toBeDefined();
    });
  });

  describe("appReducer", () => {
    const mockMediaItem: MediaItem = {
      id: "media1",
      uri: "file://test.jpg",
      type: "image",
      width: 1920,
      height: 1080,
      selected: false,
    };

    const mockProject: Project = {
      id: "project1",
      title: "Test Project",
      createdAt: Date.now(),
      updatedAt: Date.now(),
      mediaItems: [mockMediaItem],
      status: "draft",
    };

    it("should handle SET_CURRENT_PROJECT", () => {
      const state = appReducer(initialAppState, {
        type: "SET_CURRENT_PROJECT",
        project: mockProject,
      });

      expect(state.currentProject).toEqual(mockProject);
    });

    it("should handle UPDATE_CURRENT_PROJECT", () => {
      const stateWithProject: AppState = {
        ...initialAppState,
        currentProject: mockProject,
      };

      const state = appReducer(stateWithProject, {
        type: "UPDATE_CURRENT_PROJECT",
        updates: { title: "Updated Title" },
      });

      expect(state.currentProject?.title).toBe("Updated Title");
      expect(state.currentProject?.updatedAt).toBeGreaterThanOrEqual(
        mockProject.updatedAt
      );
    });

    it("should handle ADD_MEDIA_ITEMS", () => {
      const stateWithProject: AppState = {
        ...initialAppState,
        currentProject: { ...mockProject, mediaItems: [] },
      };

      const newItem: MediaItem = {
        id: "media2",
        uri: "file://test2.jpg",
        type: "image",
        width: 1080,
        height: 1920,
        selected: true,
      };

      const state = appReducer(stateWithProject, {
        type: "ADD_MEDIA_ITEMS",
        items: [newItem],
      });

      expect(state.currentProject?.mediaItems).toHaveLength(1);
      expect(state.currentProject?.mediaItems[0]).toEqual(newItem);
    });

    it("should handle REMOVE_MEDIA_ITEM", () => {
      const stateWithProject: AppState = {
        ...initialAppState,
        currentProject: mockProject,
      };

      const state = appReducer(stateWithProject, {
        type: "REMOVE_MEDIA_ITEM",
        id: "media1",
      });

      expect(state.currentProject?.mediaItems).toHaveLength(0);
    });

    it("should handle TOGGLE_MEDIA_SELECTION", () => {
      const stateWithProject: AppState = {
        ...initialAppState,
        currentProject: mockProject,
      };

      const state = appReducer(stateWithProject, {
        type: "TOGGLE_MEDIA_SELECTION",
        id: "media1",
      });

      expect(state.currentProject?.mediaItems[0].selected).toBe(true);

      const state2 = appReducer(state, {
        type: "TOGGLE_MEDIA_SELECTION",
        id: "media1",
      });

      expect(state2.currentProject?.mediaItems[0].selected).toBe(false);
    });

    it("should handle SET_ALL_SELECTED", () => {
      const multipleItems: MediaItem[] = [
        { ...mockMediaItem, id: "m1", selected: false },
        { ...mockMediaItem, id: "m2", selected: false },
        { ...mockMediaItem, id: "m3", selected: true },
      ];

      const stateWithProject: AppState = {
        ...initialAppState,
        currentProject: { ...mockProject, mediaItems: multipleItems },
      };

      const state = appReducer(stateWithProject, {
        type: "SET_ALL_SELECTED",
        selected: true,
      });

      expect(state.currentProject?.mediaItems.every((m) => m.selected)).toBe(
        true
      );

      const state2 = appReducer(state, {
        type: "SET_ALL_SELECTED",
        selected: false,
      });

      expect(state2.currentProject?.mediaItems.every((m) => !m.selected)).toBe(
        true
      );
    });

    it("should handle SET_PROJECTS", () => {
      const projects = [mockProject];
      const state = appReducer(initialAppState, {
        type: "SET_PROJECTS",
        projects,
      });

      expect(state.projects).toEqual(projects);
    });

    it("should handle ADD_PROJECT", () => {
      const state = appReducer(initialAppState, {
        type: "ADD_PROJECT",
        project: mockProject,
      });

      expect(state.projects).toHaveLength(1);
      expect(state.projects[0]).toEqual(mockProject);
    });

    it("should handle DELETE_PROJECT", () => {
      const stateWithProjects: AppState = {
        ...initialAppState,
        projects: [mockProject],
      };

      const state = appReducer(stateWithProjects, {
        type: "DELETE_PROJECT",
        id: "project1",
      });

      expect(state.projects).toHaveLength(0);
    });

    it("should handle SET_SETTINGS", () => {
      const settings = { logoUri: "file://logo.png" };
      const state = appReducer(initialAppState, {
        type: "SET_SETTINGS",
        settings,
      });

      expect(state.settings).toEqual(settings);
    });

    it("should handle UPDATE_SETTINGS", () => {
      const stateWithSettings: AppState = {
        ...initialAppState,
        settings: { logoUri: "file://old.png" },
      };

      const state = appReducer(stateWithSettings, {
        type: "UPDATE_SETTINGS",
        updates: { logoUri: "file://new.png" },
      });

      expect(state.settings.logoUri).toBe("file://new.png");
    });

    it("should handle REORDER_MEDIA", () => {
      const items: MediaItem[] = [
        { ...mockMediaItem, id: "m1" },
        { ...mockMediaItem, id: "m2" },
        { ...mockMediaItem, id: "m3" },
      ];

      const stateWithProject: AppState = {
        ...initialAppState,
        currentProject: { ...mockProject, mediaItems: items },
      };

      const state = appReducer(stateWithProject, {
        type: "REORDER_MEDIA",
        fromIndex: 0,
        toIndex: 2,
      });

      expect(state.currentProject?.mediaItems[0].id).toBe("m2");
      expect(state.currentProject?.mediaItems[1].id).toBe("m3");
      expect(state.currentProject?.mediaItems[2].id).toBe("m1");
    });

    it("should not modify state when no current project for project-specific actions", () => {
      const state = appReducer(initialAppState, {
        type: "ADD_MEDIA_ITEMS",
        items: [mockMediaItem],
      });

      expect(state).toEqual(initialAppState);
    });
  });
});
