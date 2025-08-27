import React, { useEffect } from 'react';
import { FolderOpen, GitCompare, FileJson } from 'lucide-react';
import { open } from '@tauri-apps/plugin-dialog';
import { invoke } from '@tauri-apps/api/core';
import { useStore } from './store';
import { FileExplorer } from './components/FileExplorer';
import { JsonViewer } from './components/JsonViewer';
import { JsonDiffViewer } from './components/JsonDiffViewer';
import { SearchBar } from './components/SearchBar';
import { SearchResults } from './components/SearchResults';
import { Tabs } from './components/Tabs';
import { cn } from './utils';

function App() {
  const {
    currentDirectory,
    fileTree,
    tabs,
    activeTabId,
    compareMode,
    isLoading,
    error,
    setCurrentDirectory,
    setFileTree,
    setCompareMode,
    setLoading,
    setError,
  } = useStore();

  const handleOpenDirectory = async () => {
    try {
      const selected = await open({
        directory: true,
        multiple: false,
      });
      
      console.log('Selected directory:', selected);
      
      if (selected) {
        setLoading(true);
        setError(null);
        const dirPath = typeof selected === 'string' ? selected : selected[0];
        
        console.log('Invoking read_directory with path:', dirPath);
        const nodes = await invoke<any[]>('read_directory', { dirPath });
        console.log('Received nodes:', nodes);
        
        setCurrentDirectory(dirPath);
        setFileTree(nodes);
      }
    } catch (err) {
      console.error('Error opening directory:', err);
      setError(`Failed to open directory: ${err}`);
    } finally {
      setLoading(false);
    }
  };

  const toggleCompareMode = () => {
    setCompareMode(!compareMode);
  };

  useEffect(() => {
    if (error) {
      const timer = setTimeout(() => setError(null), 5000);
      return () => clearTimeout(timer);
    }
  }, [error, setError]);
  
  // Find the active tab
  const activeTab = tabs.find(tab => tab.id === activeTabId);
  
  // Render the content for the active tab
  const renderTabContent = () => {
    if (!activeTab) {
      return (
        <div className="h-full flex items-center justify-center">
          <div className="text-center">
            <FileJson className="w-16 h-16 text-gray-300 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-600 mb-2">No tab open</h3>
            <p className="text-sm text-gray-500">
              {currentDirectory 
                ? "Select a JSON file from the explorer to view its contents"
                : "Open a directory and select a JSON file to get started"}
            </p>
          </div>
        </div>
      );
    }
    
    switch (activeTab.type) {
      case 'file':
        return activeTab.file ? <JsonViewer file={activeTab.file} /> : null;
      
      case 'comparison':
        return activeTab.files ? (
          <JsonDiffViewer file1={activeTab.files[0]} file2={activeTab.files[1]} />
        ) : null;
      
      case 'search':
        return activeTab.searchResults && activeTab.searchQuery ? (
          <SearchResults results={activeTab.searchResults} searchQuery={activeTab.searchQuery} />
        ) : null;
      
      default:
        return null;
    }
  };

  return (
    <div className="h-screen flex flex-col bg-gray-50">
      <header className="bg-white border-b border-gray-200 px-4 py-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <FileJson className="w-6 h-6 text-blue-600" />
              <h1 className="text-xl font-semibold text-gray-800">JSON Explorer</h1>
            </div>
            
            {currentDirectory && (
              <div className="text-sm text-gray-500 px-3 py-1 bg-gray-100 rounded">
                {currentDirectory}
              </div>
            )}
          </div>
          
          <div className="flex items-center gap-3">
            <SearchBar />
            
            <button
              onClick={toggleCompareMode}
              className={cn(
                "flex items-center gap-2 px-4 py-2 rounded-lg transition-colors",
                "text-sm font-medium",
                compareMode
                  ? "bg-blue-600 text-white hover:bg-blue-700"
                  : "bg-gray-200 text-gray-700 hover:bg-gray-300"
              )}
            >
              <GitCompare className="w-4 h-4" />
              Compare Mode
            </button>
            
            <button
              onClick={handleOpenDirectory}
              className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm font-medium"
            >
              <FolderOpen className="w-4 h-4" />
              Open Directory
            </button>
          </div>
        </div>
        
        {compareMode && (
          <div className="mt-3 p-2 bg-blue-50 border border-blue-200 rounded text-sm text-blue-700">
            Compare mode is active. Select two JSON files to see their differences.
          </div>
        )}
      </header>
      
      {error && (
        <div className="mx-4 mt-4 p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
          {error}
        </div>
      )}
      
      <div className="flex-1 flex overflow-hidden">
        <aside className="w-80 bg-white border-r border-gray-200 flex flex-col">
          {isLoading ? (
            <div className="flex items-center justify-center py-8">
              <div className="w-6 h-6 border-2 border-gray-300 border-t-blue-600 rounded-full animate-spin" />
            </div>
          ) : fileTree.length > 0 ? (
            <FileExplorer fileTree={fileTree} />
          ) : (
            <div className="flex flex-col h-full">
              <div className="p-3 border-b border-gray-200">
                <h2 className="text-sm font-semibold text-gray-700">File Explorer</h2>
              </div>
              <div className="flex-1 flex items-center justify-center text-center py-8 text-gray-500 text-sm">
                <div>
                  <FileJson className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                  <p>No directory opened</p>
                  <p className="text-xs mt-1">Click "Open Directory" to start</p>
                </div>
              </div>
            </div>
          )}
        </aside>
        
        <div className="flex-1 flex flex-col">
          <Tabs />
          <main className="flex-1 p-4 overflow-hidden">
            {renderTabContent()}
          </main>
        </div>
      </div>
    </div>
  );
}

export default App;