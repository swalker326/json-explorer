import React, { useState, useEffect } from 'react';
import { ChevronRight, ChevronDown, FileJson, File, Folder, FolderOpen, Circle } from 'lucide-react';
import { FileNode } from '../types';
import { useStore } from '../store';
import { invoke } from '@tauri-apps/api/core';
import { cn } from '../utils';

interface FilterableFileTreeProps {
  nodes: FileNode[];
  level?: number;
  searchQuery?: string;
}

interface FileNodeWithExpand extends FileNode {
  shouldExpand?: boolean;
}

export const FilterableFileTree: React.FC<FilterableFileTreeProps> = ({ 
  nodes, 
  level = 0, 
  searchQuery = '' 
}) => {
  const { openFile, setError, tabs, activeTabId } = useStore();
  const [expandedDirs, setExpandedDirs] = useState<Set<string>>(new Set());
  const [loadingDirs, setLoadingDirs] = useState<Set<string>>(new Set());
  
  // Auto-expand directories when searching
  useEffect(() => {
    if (searchQuery) {
      const dirsToExpand = new Set<string>();
      
      const collectExpandableDirs = (nodes: FileNode[]) => {
        nodes.forEach(node => {
          const nodeWithExpand = node as FileNodeWithExpand;
          if (node.is_dir && nodeWithExpand.shouldExpand) {
            dirsToExpand.add(node.path);
            if (node.children) {
              collectExpandableDirs(node.children);
            }
          }
        });
      };
      
      collectExpandableDirs(nodes);
      setExpandedDirs(dirsToExpand);
    } else {
      // Clear expansions when search is cleared
      setExpandedDirs(new Set());
    }
  }, [searchQuery, nodes]);
  
  // Get active tab's file path
  const activeTab = tabs.find(t => t.id === activeTabId);
  const activeFilePath = activeTab?.type === 'file' ? activeTab.file?.path : null;
  
  // Get all open file paths
  const openFilePaths = new Set(
    tabs
      .filter(t => t.type === 'file' && t.file)
      .map(t => t.file!.path)
  );

  const toggleDirectory = async (node: FileNode) => {
    if (!node.is_dir) return;

    const isExpanded = expandedDirs.has(node.path);
    
    if (isExpanded) {
      setExpandedDirs(prev => {
        const next = new Set(prev);
        next.delete(node.path);
        return next;
      });
    } else {
      setLoadingDirs(prev => new Set(prev).add(node.path));
      
      try {
        const children = await invoke<FileNode[]>('read_directory', { dirPath: node.path });
        node.children = children;
        
        setExpandedDirs(prev => new Set(prev).add(node.path));
      } catch (error) {
        setError(`Failed to read directory: ${error}`);
      } finally {
        setLoadingDirs(prev => {
          const next = new Set(prev);
          next.delete(node.path);
          return next;
        });
      }
    }
  };

  const handleFileClick = async (node: FileNode) => {
    if (node.is_dir) {
      toggleDirectory(node);
    } else {
      // Try to read any file as JSON, not just .json files
      try {
        const jsonFile = await invoke<any>('read_json_file', { filePath: node.path });
        openFile(jsonFile);
      } catch (error) {
        setError(`Failed to read file as JSON: ${error}`);
      }
    }
  };
  
  // Highlight matched text
  const highlightMatch = (text: string) => {
    if (!searchQuery) return text;
    
    const parts = text.split(new RegExp(`(${searchQuery})`, 'gi'));
    return (
      <>
        {parts.map((part, index) => 
          part.toLowerCase() === searchQuery.toLowerCase() ? (
            <span key={index} className="bg-yellow-200 font-semibold">{part}</span>
          ) : (
            part
          )
        )}
      </>
    );
  };

  return (
    <div className="select-none">
      {nodes.map((node) => {
        const isExpanded = expandedDirs.has(node.path);
        const isLoading = loadingDirs.has(node.path);
        const isActive = node.path === activeFilePath;
        const isOpen = openFilePaths.has(node.path);
        
        return (
          <div key={node.path}>
            <div
              className={cn(
                "flex items-center gap-1 px-2 py-1 cursor-pointer rounded relative",
                "group transition-colors",
                isActive && "bg-blue-100 hover:bg-blue-200 border-l-2 border-blue-500",
                !isActive && isOpen && "bg-gray-50 hover:bg-gray-100 border-l-2 border-gray-300",
                !isActive && !isOpen && "hover:bg-gray-100"
              )}
              style={{ paddingLeft: `${level * 16 + 8}px` }}
              onClick={() => handleFileClick(node)}
            >
              {node.is_dir ? (
                <>
                  {isLoading ? (
                    <div className="w-4 h-4 border-2 border-gray-300 border-t-gray-600 rounded-full animate-spin" />
                  ) : isExpanded ? (
                    <ChevronDown className="w-4 h-4 text-gray-500" />
                  ) : (
                    <ChevronRight className="w-4 h-4 text-gray-500" />
                  )}
                  {isExpanded ? (
                    <FolderOpen className="w-4 h-4 text-blue-500" />
                  ) : (
                    <Folder className="w-4 h-4 text-blue-500" />
                  )}
                </>
              ) : (
                <>
                  <div className="w-4" />
                  {node.name.endsWith('.json') ? (
                    <FileJson className={cn(
                      "w-4 h-4",
                      isActive ? "text-blue-700" : isOpen ? "text-green-700" : "text-green-600"
                    )} />
                  ) : (
                    <File className={cn(
                      "w-4 h-4",
                      isActive ? "text-blue-700" : isOpen ? "text-blue-700" : "text-blue-600"
                    )} />
                  )}
                </>
              )}
              <span className={cn(
                "text-sm flex-1",
                isActive ? "text-blue-900 font-medium" : isOpen ? "text-gray-800 font-medium" : "text-gray-700",
                "group-hover:text-gray-900"
              )}>
                {highlightMatch(node.name)}
              </span>
              {!node.is_dir && isOpen && (
                <Circle className={cn(
                  "w-2 h-2 fill-current",
                  isActive ? "text-blue-600" : "text-gray-400"
                )} />
              )}
            </div>
            
            {node.is_dir && isExpanded && node.children && node.children.length > 0 && (
              <FilterableFileTree nodes={node.children} level={level + 1} searchQuery={searchQuery} />
            )}
          </div>
        );
      })}
    </div>
  );
};