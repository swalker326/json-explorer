import React, { useState, useMemo } from 'react';
import { Search, X } from 'lucide-react';
import { FileNode } from '../types';
import { FilterableFileTree } from './FilterableFileTree';
import { cn } from '../utils';

interface FileExplorerProps {
  fileTree: FileNode[];
}

// Recursively filter nodes based on search query and mark directories to expand
const filterNodes = (nodes: FileNode[], query: string): FileNode[] => {
  if (!query) return nodes;
  
  const lowerQuery = query.toLowerCase();
  
  return nodes.reduce((filtered: FileNode[], node) => {
    const nameMatches = node.name.toLowerCase().includes(lowerQuery);
    
    if (node.is_dir && node.children) {
      // For directories, check if any children match
      const filteredChildren = filterNodes(node.children, query);
      
      if (filteredChildren.length > 0 || nameMatches) {
        // Include directory if it matches or has matching children
        // Mark it to be expanded if it has matching children
        filtered.push({
          ...node,
          children: filteredChildren,
          // Add a flag to indicate this should be expanded in search
          shouldExpand: filteredChildren.length > 0
        } as FileNode & { shouldExpand?: boolean });
      }
    } else if (nameMatches) {
      // Include files that match
      filtered.push(node);
    }
    
    return filtered;
  }, []);
};

export const FileExplorer: React.FC<FileExplorerProps> = ({ fileTree }) => {
  const [searchQuery, setSearchQuery] = useState('');
  
  // Filter the file tree based on search query
  const filteredTree = useMemo(() => {
    return filterNodes(fileTree, searchQuery);
  }, [fileTree, searchQuery]);
  
  const handleClearSearch = () => {
    setSearchQuery('');
  };
  
  return (
    <div className="flex flex-col h-full">
      <div className="p-3 border-b border-gray-200">
        <h2 className="text-sm font-semibold text-gray-700 mb-2">File Explorer</h2>
        
        {/* Search Input */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter files..."
            className={cn(
              "w-full pl-9 pr-8 py-1.5 text-sm",
              "bg-gray-50 border border-gray-200 rounded-lg",
              "focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent",
              "placeholder-gray-400"
            )}
          />
          {searchQuery && (
            <button
              onClick={handleClearSearch}
              className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 hover:bg-gray-200 rounded"
            >
              <X className="w-3.5 h-3.5 text-gray-500" />
            </button>
          )}
        </div>
        
        {searchQuery && (
          <div className="mt-2 text-xs text-gray-500">
            {filteredTree.length === 0 ? (
              <span className="text-red-600">No files match "{searchQuery}"</span>
            ) : (
              <span>Showing matches for "{searchQuery}"</span>
            )}
          </div>
        )}
      </div>
      
      <div className="flex-1 overflow-auto p-2">
        {filteredTree.length > 0 ? (
          <FilterableFileTree nodes={filteredTree} searchQuery={searchQuery} />
        ) : searchQuery ? (
          <div className="text-center py-8 text-gray-500 text-sm">
            <Search className="w-8 h-8 text-gray-300 mx-auto mb-2" />
            <p>No files found matching</p>
            <p className="font-medium">"{searchQuery}"</p>
          </div>
        ) : (
          <FilterableFileTree nodes={fileTree} searchQuery={searchQuery} />
        )}
      </div>
    </div>
  );
};