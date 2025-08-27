import React, { useState } from 'react';
import { FileJson, Search, X, ChevronRight, Key, Type, GitCompare, Check, Eye } from 'lucide-react';
import { FileSearchResult, SearchMatch } from '../types';
import { useStore } from '../store';
import { invoke } from '@tauri-apps/api/core';
import { cn } from '../utils';

interface SearchResultsProps {
  results: FileSearchResult[];
  searchQuery: string;
}

const highlightText = (text: string, query: string): React.ReactNode => {
  if (!query) return text;
  
  const parts = text.split(new RegExp(`(${query})`, 'gi'));
  return parts.map((part, index) => 
    part.toLowerCase() === query.toLowerCase() 
      ? <span key={index} className="bg-yellow-300 font-semibold">{part}</span>
      : part
  );
};

const MatchCard: React.FC<{ match: SearchMatch; query: string; filePath: string }> = ({ match, query, filePath }) => {
  const { openFile } = useStore();
  
  const handleOpenFile = async () => {
    try {
      const jsonFile = await invoke<any>('read_json_file', { filePath });
      openFile(jsonFile);
    } catch (error) {
      console.error('Failed to open file:', error);
    }
  };
  
  const formatValue = (value: any, depth: number = 0): string => {
    const maxDepth = 2;
    
    if (value === null) return 'null';
    if (value === undefined) return 'undefined';
    if (typeof value === 'string') {
      // Add quotes for string values in nested objects/arrays
      return depth > 0 ? `"${value}"` : value;
    }
    if (typeof value === 'boolean') return value.toString();
    if (typeof value === 'number') return value.toString();
    
    // Prevent deep recursion
    if (depth >= maxDepth) {
      if (Array.isArray(value)) return `[${value.length} items]`;
      if (typeof value === 'object') return `{${Object.keys(value).length} fields}`;
    }
    
    if (Array.isArray(value)) {
      // For arrays, show a preview
      if (value.length === 0) return '[]';
      if (value.length <= 2) {
        const items = value.map(v => {
          const formatted = formatValue(v, depth + 1);
          return formatted.length > 30 ? formatted.substring(0, 27) + '...' : formatted;
        });
        return `[${items.join(', ')}]`;
      }
      const firstItem = formatValue(value[0], depth + 1);
      const preview = firstItem.length > 30 ? firstItem.substring(0, 27) + '...' : firstItem;
      return `[${preview}, ... +${value.length - 1} more]`;
    }
    
    if (typeof value === 'object') {
      // For objects, show a compact preview
      const keys = Object.keys(value);
      if (keys.length === 0) return '{}';
      if (keys.length <= 2) {
        const entries = keys.map(k => {
          const val = formatValue(value[k], depth + 1);
          const formatted = val.length > 20 ? val.substring(0, 17) + '...' : val;
          return `${k}: ${formatted}`;
        });
        return `{${entries.join(', ')}}`;
      }
      const firstKey = keys[0];
      const firstVal = formatValue(value[firstKey], depth + 1);
      const preview = firstVal.length > 20 ? firstVal.substring(0, 17) + '...' : firstVal;
      return `{${firstKey}: ${preview}, ... +${keys.length - 1} more}`;
    }
    
    return String(value);
  };
  
  return (
    <div className="border-l-4 border-blue-400 pl-3 py-2 hover:bg-gray-50 cursor-pointer" onClick={handleOpenFile}>
      <div className="flex items-center gap-2 mb-1">
        {match.match_type === 'key' ? (
          <Key className="w-3 h-3 text-blue-600" />
        ) : (
          <Type className="w-3 h-3 text-green-600" />
        )}
        <span className="text-xs font-medium text-gray-600">
          {match.match_type === 'key' ? 'Key match' : 'Value match'}
        </span>
        <ChevronRight className="w-3 h-3 text-gray-400" />
        <span className="text-xs text-gray-500 font-mono">
          {match.path.join('.')}
        </span>
      </div>
      
      <div className="space-y-1 text-xs font-mono">
        {match.context_before.length > 0 && (
          <div className="text-gray-400">
            {match.context_before.map((line, idx) => (
              <div key={idx} className="pl-4">{line}</div>
            ))}
          </div>
        )}
        
        <div className="bg-yellow-50 -mx-3 px-3 py-1">
          <div className="pl-4 font-semibold">
            {match.match_type === 'key' ? (
              <div className="flex items-start gap-1">
                <span>{highlightText(match.key, query)}:</span>
                <span className="text-gray-600 font-normal">
                  {(() => {
                    const formatted = formatValue(match.value);
                    return formatted.length > 150 ? formatted.substring(0, 150) + '...' : formatted;
                  })()}
                </span>
              </div>
            ) : (
              <div className="flex items-start gap-1">
                <span className="text-gray-600">{match.key}:</span>
                <span>
                  {typeof match.value === 'string' ? (
                    highlightText(match.value.length > 150 ? match.value.substring(0, 150) + '...' : match.value, query)
                  ) : (
                    <span className="text-gray-600 font-normal">{formatValue(match.value)}</span>
                  )}
                </span>
              </div>
            )}
          </div>
        </div>
        
        {match.context_after.length > 0 && (
          <div className="text-gray-400">
            {match.context_after.map((line, idx) => (
              <div key={idx} className="pl-4">{line}</div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export const SearchResults: React.FC<SearchResultsProps> = ({ results, searchQuery }) => {
  const { 
    openFile, 
    openComparison,
    compareMode,
    setCompareMode
  } = useStore();
  
  const [selectedForCompare, setSelectedForCompare] = useState<Set<string>>(new Set());
  
  const totalMatches = results.reduce((acc, file) => acc + file.total_matches, 0);
  
  const handleOpenFile = async (filePath: string) => {
    try {
      const jsonFile = await invoke<any>('read_json_file', { filePath });
      openFile(jsonFile);
    } catch (error) {
      console.error('Failed to open file:', error);
    }
  };
  
  const handleToggleCompareSelection = (filePath: string) => {
    const newSelected = new Set(selectedForCompare);
    if (newSelected.has(filePath)) {
      newSelected.delete(filePath);
      console.log('Deselected file:', filePath);
    } else {
      // Don't allow selecting the same file that's already selected
      if (selectedForCompare.has(filePath)) {
        console.warn('File already selected:', filePath);
        return;
      }
      
      if (newSelected.size >= 2) {
        // Remove the first selected to maintain max 2 selections
        const first = Array.from(newSelected)[0];
        newSelected.delete(first);
        console.log('Removed first selection to make room:', first);
      }
      newSelected.add(filePath);
      console.log('Selected file for comparison:', filePath);
    }
    setSelectedForCompare(newSelected);
    console.log('Current selections:', Array.from(newSelected));
  };
  
  const handleCompareSelected = async () => {
    const paths = Array.from(selectedForCompare);
    console.log('Starting comparison with paths:', paths);
    
    if (paths.length === 2) {
      // Check if same file selected twice (shouldn't happen but double check)
      if (paths[0] === paths[1]) {
        console.error('Cannot compare a file with itself');
        return;
      }
      
      // Load both files
      const loadedFiles = [];
      for (const path of paths) {
        try {
          console.log('Loading file for comparison:', path);
          const jsonFile = await invoke<any>('read_json_file', { filePath: path });
          console.log('Loaded file:', jsonFile.name, 'Path:', jsonFile.path);
          loadedFiles.push(jsonFile);
        } catch (error) {
          console.error('Failed to open file for comparison:', path, error);
        }
      }
      
      // Open comparison tab with both files
      if (loadedFiles.length === 2) {
        console.log('Opening comparison tab with files:', 
          loadedFiles[0].name, 'vs', loadedFiles[1].name);
        openComparison(loadedFiles[0], loadedFiles[1]);
        setSelectedForCompare(new Set());
        setCompareMode(false);
      } else {
        console.error('Failed to load both files for comparison');
      }
    }
  };
  
  const toggleCompareMode = () => {
    setCompareMode(!compareMode);
    setSelectedForCompare(new Set());
  };
  
  return (
    <div className="h-full flex flex-col bg-white rounded-lg shadow-sm border border-gray-200">
      <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200 bg-gray-50">
        <div className="flex items-center gap-3">
          <Search className="w-5 h-5 text-blue-600" />
          <div>
            <h3 className="text-sm font-semibold text-gray-800">
              Search Results for "{searchQuery}"
            </h3>
            <p className="text-xs text-gray-500">
              {totalMatches} match{totalMatches !== 1 ? 'es' : ''} in {results.length} file{results.length !== 1 ? 's' : ''}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={toggleCompareMode}
            className={cn(
              "flex items-center gap-2 px-3 py-1.5 rounded-lg transition-colors text-xs font-medium",
              compareMode
                ? "bg-blue-600 text-white hover:bg-blue-700"
                : "bg-gray-200 text-gray-700 hover:bg-gray-300"
            )}
          >
            <GitCompare className="w-3 h-3" />
            Select for Compare
          </button>
          {compareMode && selectedForCompare.size === 2 && (
            <button
              onClick={handleCompareSelected}
              className="flex items-center gap-2 px-3 py-1.5 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors text-xs font-medium"
            >
              <Check className="w-3 h-3" />
              Compare Selected
            </button>
          )}
        </div>
      </div>
      
      {compareMode && selectedForCompare.size > 0 && (
        <div className="px-4 py-2 bg-blue-50 border-b border-blue-200 text-sm">
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="text-blue-700">
                {selectedForCompare.size} of 2 files selected for comparison
              </span>
              {selectedForCompare.size === 2 && (
                <span className="text-blue-600 font-medium">
                  Click "Compare Selected" to view the diff
                </span>
              )}
            </div>
            <div className="text-xs text-blue-600 space-y-1">
              {Array.from(selectedForCompare).map((path, idx) => (
                <div key={path} className="flex items-center gap-2">
                  <span className="font-bold">File {idx + 1}:</span>
                  <span className="font-mono truncate" title={path}>
                    {path.length > 60 ? '...' + path.slice(-57) : path}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
      
      <div className="flex-1 overflow-auto p-4">
        <div className="space-y-4">
          {results.map((fileResult, fileIndex) => {
            const isSelected = selectedForCompare.has(fileResult.file_path);
            const selectionOrder = Array.from(selectedForCompare).indexOf(fileResult.file_path) + 1;
            
            return (
              <div 
                key={fileIndex} 
                className={cn(
                  "bg-white border rounded-lg overflow-hidden transition-all",
                  isSelected ? "border-blue-400 border-2 shadow-md" : "border-gray-200"
                )}
              >
                <div className="flex items-center justify-between px-4 py-3 bg-gray-50 border-b border-gray-200">
                  <div className="flex items-center gap-2">
                    {compareMode && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleToggleCompareSelection(fileResult.file_path);
                        }}
                        className={cn(
                          "w-6 h-6 rounded border-2 flex items-center justify-center transition-colors",
                          isSelected 
                            ? "bg-blue-600 border-blue-600 text-white" 
                            : "border-gray-300 hover:border-blue-400"
                        )}
                      >
                        {isSelected && (
                          <span className="text-xs font-bold">{selectionOrder}</span>
                        )}
                      </button>
                    )}
                    <FileJson className="w-4 h-4 text-green-600" />
                    <span className="text-sm font-medium text-gray-700">
                      {fileResult.file_name}
                    </span>
                    <span className="text-xs text-gray-500 px-2 py-1 bg-gray-200 rounded">
                      {fileResult.total_matches} match{fileResult.total_matches !== 1 ? 'es' : ''}
                    </span>
                    {isSelected && (
                      <span className="text-xs text-blue-600 px-2 py-1 bg-blue-100 rounded font-medium">
                        Selected for compare
                      </span>
                    )}
                  </div>
                  <button 
                    onClick={() => handleOpenFile(fileResult.file_path)}
                    className="flex items-center gap-1 text-xs text-blue-600 hover:text-blue-700 font-medium px-2 py-1 hover:bg-blue-50 rounded"
                  >
                    <Eye className="w-3 h-3" />
                    View File
                  </button>
                </div>
              
                <div className="divide-y divide-gray-100">
                  {fileResult.matches.slice(0, 3).map((match, matchIndex) => (
                    <MatchCard 
                      key={matchIndex} 
                      match={match} 
                      query={searchQuery}
                      filePath={fileResult.file_path}
                    />
                  ))}
                  
                  {fileResult.total_matches > 3 && (
                    <div 
                      className="px-4 py-2 text-center text-xs text-blue-600 hover:bg-blue-50 cursor-pointer"
                      onClick={() => handleOpenFile(fileResult.file_path)}
                    >
                      View all {fileResult.total_matches} matches in this file →
                    </div>
                  )}
                </div>
              </div>
            );
          })}
          
          {results.length === 0 && (
            <div className="text-center py-12">
              <Search className="w-12 h-12 text-gray-300 mx-auto mb-4" />
              <h4 className="text-lg font-medium text-gray-600 mb-2">No matches found</h4>
              <p className="text-sm text-gray-500">
                Try searching with different keywords
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};