import React, { useRef, useState, useEffect } from 'react';
import { X, FileJson, GitCompare, Search, ChevronLeft, ChevronRight } from 'lucide-react';
import { Tab } from '../types';
import { useStore } from '../store';
import { cn } from '../utils';

export const Tabs: React.FC = () => {
  const { tabs, activeTabId, setActiveTab, removeTab } = useStore();
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);
  
  // Check scroll position and update button states
  const checkScrollPosition = () => {
    if (!scrollContainerRef.current) return;
    const { scrollLeft, scrollWidth, clientWidth } = scrollContainerRef.current;
    setCanScrollLeft(scrollLeft > 0);
    setCanScrollRight(scrollLeft < scrollWidth - clientWidth - 1);
  };
  
  // Scroll to active tab when it changes
  useEffect(() => {
    if (activeTabId && scrollContainerRef.current) {
      const activeElement = scrollContainerRef.current.querySelector(`[data-tab-id="${activeTabId}"]`);
      if (activeElement) {
        activeElement.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
      }
    }
  }, [activeTabId]);
  
  // Check scroll position on mount and when tabs change
  useEffect(() => {
    checkScrollPosition();
    const container = scrollContainerRef.current;
    if (container) {
      container.addEventListener('scroll', checkScrollPosition);
      window.addEventListener('resize', checkScrollPosition);
      return () => {
        container.removeEventListener('scroll', checkScrollPosition);
        window.removeEventListener('resize', checkScrollPosition);
      };
    }
  }, [tabs]);
  
  const scrollTabs = (direction: 'left' | 'right') => {
    if (!scrollContainerRef.current) return;
    const scrollAmount = 200;
    scrollContainerRef.current.scrollBy({
      left: direction === 'left' ? -scrollAmount : scrollAmount,
      behavior: 'smooth'
    });
  };
  
  if (tabs.length === 0) return null;
  
  const getTabIcon = (tab: Tab) => {
    switch (tab.type) {
      case 'file':
        return <FileJson className="w-3 h-3" />;
      case 'comparison':
        return <GitCompare className="w-3 h-3" />;
      case 'search':
        return <Search className="w-3 h-3" />;
    }
  };
  
  const handleCloseTab = (e: React.MouseEvent, tabId: string) => {
    e.stopPropagation();
    removeTab(tabId);
  };
  
  const handleMiddleClick = (e: React.MouseEvent, tabId: string) => {
    if (e.button === 1) { // Middle mouse button
      e.preventDefault();
      removeTab(tabId);
    }
  };
  
  return (
    <div className="relative bg-gray-100 border-b border-gray-200">
      <div className="flex items-center">
        <button
          onClick={() => scrollTabs('left')}
          className={cn(
            "absolute left-0 z-10 p-1 bg-gray-100 hover:bg-gray-200 border-r border-gray-300 shadow-md transition-all",
            canScrollLeft ? "opacity-100" : "opacity-0 pointer-events-none"
          )}
        >
          <ChevronLeft className="w-4 h-4 text-gray-600" />
        </button>
        
        <div 
          ref={scrollContainerRef}
          className="flex-1 overflow-x-auto tabs-scrollbar"
          style={{ scrollbarGutter: 'stable' }}
        >
          <div className="flex flex-nowrap">
            {tabs.map(tab => (
              <div
                key={tab.id}
                data-tab-id={tab.id}
                onClick={() => setActiveTab(tab.id)}
                onMouseDown={(e) => handleMiddleClick(e, tab.id)}
                className={cn(
                  "group flex items-center gap-2 px-3 py-2 border-r border-gray-200 cursor-pointer transition-colors",
                  "min-w-[120px] max-w-[200px] flex-shrink-0",
                  activeTabId === tab.id
                    ? "bg-white text-gray-900 border-b-2 border-b-blue-500"
                    : "bg-gray-50 text-gray-600 hover:bg-gray-100 hover:text-gray-800"
                )}
              >
            <div className={cn(
              "flex-shrink-0",
              activeTabId === tab.id ? "text-blue-600" : "text-gray-500"
            )}>
              {getTabIcon(tab)}
            </div>
            
            <span className="text-xs font-medium truncate" title={tab.title}>
              {tab.title}
            </span>
            
            <button
              onClick={(e) => handleCloseTab(e, tab.id)}
              className={cn(
                "flex-shrink-0 p-0.5 rounded transition-opacity",
                activeTabId === tab.id
                  ? "opacity-100 hover:bg-gray-200"
                  : "opacity-0 group-hover:opacity-100 hover:bg-gray-200"
              )}
            >
              <X className="w-3 h-3" />
            </button>
              </div>
            ))}
          </div>
        </div>
        
        <button
          onClick={() => scrollTabs('right')}
          className={cn(
            "absolute right-0 z-10 p-1 bg-gray-100 hover:bg-gray-200 border-l border-gray-300 shadow-md transition-all",
            canScrollRight ? "opacity-100" : "opacity-0 pointer-events-none"
          )}
        >
          <ChevronRight className="w-4 h-4 text-gray-600" />
        </button>
      </div>
    </div>
  );
};