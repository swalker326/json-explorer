export interface FileNode {
  name: string;
  path: string;
  is_dir: boolean;
  children?: FileNode[];
}

export interface JsonFile {
  path: string;
  name: string;
  content: any;
}

export type TabType = 'file' | 'comparison' | 'search';

export interface Tab {
  id: string;
  type: TabType;
  title: string;
  file?: JsonFile;
  files?: [JsonFile, JsonFile]; // For comparison tabs
  searchQuery?: string;
  searchResults?: FileSearchResult[];
  isDirty?: boolean;
}

export interface SearchMatch {
  path: string[];
  key: string;
  value: any;
  line_number: number;
  context_before: string[];
  context_after: string[];
  match_type: 'key' | 'value';
}

export interface FileSearchResult {
  file_path: string;
  file_name: string;
  matches: SearchMatch[];
  total_matches: number;
}