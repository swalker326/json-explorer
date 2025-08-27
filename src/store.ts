import { create } from 'zustand';
import { FileNode, JsonFile, FileSearchResult, Tab } from './types';

interface AppState {
  currentDirectory: string | null;
  fileTree: FileNode[];
  tabs: Tab[];
  activeTabId: string | null;
  searchQuery: string;
  searchResults: FileSearchResult[];
  showSearchResults: boolean;
  isLoading: boolean;
  isSearching: boolean;
  error: string | null;
  compareMode: boolean;
  
  // Directory and file tree
  setCurrentDirectory: (dir: string | null) => void;
  setFileTree: (tree: FileNode[]) => void;
  
  // Tab management
  addTab: (tab: Omit<Tab, 'id'>) => string;
  removeTab: (tabId: string) => void;
  setActiveTab: (tabId: string) => void;
  updateTab: (tabId: string, updates: Partial<Tab>) => void;
  getTab: (tabId: string) => Tab | undefined;
  closeAllTabs: () => void;
  
  // File operations
  openFile: (file: JsonFile) => void;
  openComparison: (file1: JsonFile, file2: JsonFile) => void;
  
  // Search
  setSearchQuery: (query: string) => void;
  setSearchResults: (results: FileSearchResult[]) => void;
  setShowSearchResults: (show: boolean) => void;
  openSearchTab: (query: string, results: FileSearchResult[]) => void;
  
  // UI state
  setLoading: (loading: boolean) => void;
  setSearching: (searching: boolean) => void;
  setError: (error: string | null) => void;
  setCompareMode: (mode: boolean) => void;
}

function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}

export const useStore = create<AppState>((set, get) => ({
  currentDirectory: null,
  fileTree: [],
  tabs: [],
  activeTabId: null,
  searchQuery: '',
  searchResults: [],
  showSearchResults: false,
  isLoading: false,
  isSearching: false,
  error: null,
  compareMode: false,
  
  setCurrentDirectory: (dir) => set({ currentDirectory: dir }),
  setFileTree: (tree) => set({ fileTree: tree }),
  
  // Tab management
  addTab: (tabData) => {
    const id = generateId();
    const tab: Tab = { ...tabData, id };
    
    set((state) => ({
      tabs: [...state.tabs, tab],
      activeTabId: id
    }));
    
    return id;
  },
  
  removeTab: (tabId) => {
    set((state) => {
      const newTabs = state.tabs.filter(t => t.id !== tabId);
      let newActiveId = state.activeTabId;
      
      // If we're closing the active tab, switch to another
      if (state.activeTabId === tabId) {
        const closedIndex = state.tabs.findIndex(t => t.id === tabId);
        if (newTabs.length > 0) {
          // Try to activate the tab to the right, or to the left if it was the last tab
          const newIndex = Math.min(closedIndex, newTabs.length - 1);
          newActiveId = newTabs[newIndex].id;
        } else {
          newActiveId = null;
        }
      }
      
      return {
        tabs: newTabs,
        activeTabId: newActiveId
      };
    });
  },
  
  setActiveTab: (tabId) => set({ activeTabId: tabId }),
  
  updateTab: (tabId, updates) => {
    set((state) => ({
      tabs: state.tabs.map(tab => 
        tab.id === tabId ? { ...tab, ...updates } : tab
      )
    }));
  },
  
  getTab: (tabId) => {
    return get().tabs.find(t => t.id === tabId);
  },
  
  closeAllTabs: () => set({ tabs: [], activeTabId: null }),
  
  // File operations
  openFile: (file) => {
    const state = get();
    
    // Check if file is already open
    const existingTab = state.tabs.find(t => 
      t.type === 'file' && t.file?.path === file.path
    );
    
    if (existingTab) {
      set({ activeTabId: existingTab.id });
    } else {
      state.addTab({
        type: 'file',
        title: file.name,
        file
      });
    }
  },
  
  openComparison: (file1, file2) => {
    const state = get();
    
    // Check if this comparison is already open
    const existingTab = state.tabs.find(t => 
      t.type === 'comparison' && 
      t.files && 
      ((t.files[0].path === file1.path && t.files[1].path === file2.path) ||
       (t.files[0].path === file2.path && t.files[1].path === file1.path))
    );
    
    if (existingTab) {
      set({ activeTabId: existingTab.id });
    } else {
      state.addTab({
        type: 'comparison',
        title: `${file1.name} ↔ ${file2.name}`,
        files: [file1, file2]
      });
    }
  },
  
  // Search
  setSearchQuery: (query) => set({ searchQuery: query }),
  setSearchResults: (results) => set({ searchResults: results }),
  setShowSearchResults: (show) => set({ showSearchResults: show }),
  
  openSearchTab: (query, results) => {
    const state = get();
    
    // Check if search tab with same query exists
    const existingTab = state.tabs.find(t => 
      t.type === 'search' && t.searchQuery === query
    );
    
    if (existingTab) {
      // Update results and activate
      state.updateTab(existingTab.id, { searchResults: results });
      set({ activeTabId: existingTab.id });
    } else {
      state.addTab({
        type: 'search',
        title: `Search: "${query}"`,
        searchQuery: query,
        searchResults: results
      });
    }
  },
  
  // UI state
  setLoading: (loading) => set({ isLoading: loading }),
  setSearching: (searching) => set({ isSearching: searching }),
  setError: (error) => set({ error }),
  setCompareMode: (mode) => set({ compareMode: mode }),
}));