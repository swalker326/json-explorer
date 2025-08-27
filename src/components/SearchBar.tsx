import React, { useState, useEffect } from 'react';
import { Search, X, Loader2 } from 'lucide-react';
import { useStore } from '../store';
import { cn } from '../utils';
import { invoke } from '@tauri-apps/api/core';
import { FileSearchResult } from '../types';

export const SearchBar: React.FC = () => {
  const { 
    searchQuery, 
    setSearchQuery, 
    currentDirectory, 
    openSearchTab,
    isSearching,
    setSearching 
  } = useStore();
  
  const [localQuery, setLocalQuery] = useState(searchQuery);
  
  useEffect(() => {
    const timer = setTimeout(async () => {
      if (localQuery !== searchQuery) {
        setSearchQuery(localQuery);
        
        if (localQuery && currentDirectory) {
          setSearching(true);
          try {
            const results = await invoke<FileSearchResult[]>('search_json_files', {
              dirPath: currentDirectory,
              searchQuery: localQuery
            });
            if (results.length > 0) {
              openSearchTab(localQuery, results);
            }
          } catch (error) {
            console.error('Search failed:', error);
          } finally {
            setSearching(false);
          }
        }
      }
    }, 500); // 500ms debounce
    
    return () => clearTimeout(timer);
  }, [localQuery, searchQuery, currentDirectory, setSearchQuery, openSearchTab, setSearching]);
  
  const handleClear = () => {
    setLocalQuery('');
    setSearchQuery('');
  };
  
  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      handleClear();
    }
  };
  
  return (
    <div className="relative">
      {isSearching ? (
        <Loader2 className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-blue-500 animate-spin" />
      ) : (
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
      )}
      <input
        type="text"
        value={localQuery}
        onChange={(e) => setLocalQuery(e.target.value)}
        onKeyDown={handleKeyPress}
        placeholder="Search keys and values..."
        disabled={!currentDirectory}
        className={cn(
          "w-full pl-9 pr-9 py-2 text-sm",
          "border border-gray-300 rounded-lg",
          "focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent",
          "placeholder-gray-400",
          "disabled:bg-gray-50 disabled:text-gray-400"
        )}
      />
      {localQuery && (
        <button
          onClick={handleClear}
          className="absolute right-3 top-1/2 -translate-y-1/2 p-0.5 hover:bg-gray-200 rounded"
        >
          <X className="w-3 h-3 text-gray-500" />
        </button>
      )}
    </div>
  );
};