import React, { useMemo, useState, useRef, useEffect } from 'react';
import { X, ArrowLeftRight, ChevronRight, ChevronDown, Plus, Minus, Edit2, Check } from 'lucide-react';
import { JsonFile } from '../types';
import { useStore } from '../store';
import { cn } from '../utils';

interface JsonDiffViewerProps {
  file1: JsonFile;
  file2: JsonFile;
}

interface DiffNode {
  key: string;
  path: string;
  type: 'added' | 'removed' | 'modified' | 'unchanged';
  value1?: any;
  value2?: any;
  children1?: DiffNode[];
  children2?: DiffNode[];
  isExpandable: boolean;
}

const createDiffTree = (obj1: any, obj2: any, path: string = ''): DiffNode[] => {
  const allKeys = new Set<string>();
  
  if (obj1 && typeof obj1 === 'object' && !Array.isArray(obj1)) {
    Object.keys(obj1).forEach(key => allKeys.add(key));
  }
  if (obj2 && typeof obj2 === 'object' && !Array.isArray(obj2)) {
    Object.keys(obj2).forEach(key => allKeys.add(key));
  }
  
  const nodes: DiffNode[] = [];
  
  if (Array.isArray(obj1) || Array.isArray(obj2)) {
    const arr1 = Array.isArray(obj1) ? obj1 : [];
    const arr2 = Array.isArray(obj2) ? obj2 : [];
    const maxLen = Math.max(arr1.length, arr2.length);
    
    for (let i = 0; i < maxLen; i++) {
      const itemPath = path ? `${path}[${i}]` : `[${i}]`;
      const val1 = arr1[i];
      const val2 = arr2[i];
      
      let type: DiffNode['type'] = 'unchanged';
      if (i >= arr1.length) type = 'added';
      else if (i >= arr2.length) type = 'removed';
      else if (JSON.stringify(val1) !== JSON.stringify(val2)) type = 'modified';
      
      const isExpandable = (val1 && typeof val1 === 'object') || (val2 && typeof val2 === 'object');
      
      nodes.push({
        key: `[${i}]`,
        path: itemPath,
        type,
        value1: val1,
        value2: val2,
        children1: isExpandable && val1 ? createDiffTree(val1, val2 || {}, itemPath) : undefined,
        children2: isExpandable && val2 ? createDiffTree(val1 || {}, val2, itemPath) : undefined,
        isExpandable
      });
    }
  } else {
    Array.from(allKeys).sort().forEach(key => {
      const currentPath = path ? `${path}.${key}` : key;
      const val1 = obj1?.[key];
      const val2 = obj2?.[key];
      
      let type: DiffNode['type'] = 'unchanged';
      if (!(key in (obj1 || {}))) type = 'added';
      else if (!(key in (obj2 || {}))) type = 'removed';
      else if (JSON.stringify(val1) !== JSON.stringify(val2)) type = 'modified';
      
      const isExpandable = (val1 && typeof val1 === 'object') || (val2 && typeof val2 === 'object');
      
      nodes.push({
        key,
        path: currentPath,
        type,
        value1: val1,
        value2: val2,
        children1: isExpandable && val1 ? createDiffTree(val1, val2 || {}, currentPath) : undefined,
        children2: isExpandable && val2 ? createDiffTree(val1 || {}, val2, currentPath) : undefined,
        isExpandable
      });
    });
  }
  
  return nodes;
};

const formatValue = (value: any): string => {
  if (value === null) return 'null';
  if (value === undefined) return 'undefined';
  if (typeof value === 'string') return `"${value}"`;
  if (typeof value === 'boolean') return value.toString();
  if (typeof value === 'number') return value.toString();
  if (Array.isArray(value)) return `Array[${value.length}]`;
  if (typeof value === 'object') return `Object{${Object.keys(value).length}}`;
  return String(value);
};

interface DiffNodeViewProps {
  node: DiffNode;
  side: 'left' | 'right';
  level: number;
  expandedPaths: Set<string>;
  onToggleExpand: (path: string) => void;
}

const DiffNodeView: React.FC<DiffNodeViewProps> = ({ node, side, level, expandedPaths, onToggleExpand }) => {
  const isExpanded = expandedPaths.has(node.path);
  const value = side === 'left' ? node.value1 : node.value2;
  const children = side === 'left' ? node.children1 : node.children2;
  
  // Determine if this side should be highlighted
  const shouldHighlight = side === 'left' 
    ? (node.type === 'removed' || node.type === 'modified')
    : (node.type === 'added' || node.type === 'modified');
  
  // Don't render removed items on the right or added items on the left
  if (side === 'left' && node.type === 'added') {
    return (
      <div style={{ marginLeft: `${level * 20}px` }} className="h-6"></div>
    );
  }
  if (side === 'right' && node.type === 'removed') {
    return (
      <div style={{ marginLeft: `${level * 20}px` }} className="h-6"></div>
    );
  }
  
  const getDiffIcon = () => {
    if (!shouldHighlight) return null;
    if (node.type === 'added') return <Plus className="w-3 h-3 text-green-600" />;
    if (node.type === 'removed') return <Minus className="w-3 h-3 text-red-600" />;
    if (node.type === 'modified') return <Edit2 className="w-3 h-3 text-yellow-600" />;
    return null;
  };
  
  const getHighlightClass = () => {
    if (!shouldHighlight) return '';
    if (node.type === 'added') return 'bg-green-100 border-l-2 border-green-500';
    if (node.type === 'removed') return 'bg-red-100 border-l-2 border-red-500';
    if (node.type === 'modified') return 'bg-yellow-100 border-l-2 border-yellow-500';
    return '';
  };
  
  return (
    <>
      <div 
        className={cn(
          "flex items-center gap-1 py-0.5 px-2 font-mono text-sm hover:bg-gray-50",
          getHighlightClass()
        )}
        style={{ marginLeft: `${level * 20}px` }}
      >
        {node.isExpandable && (
          <button
            onClick={() => onToggleExpand(node.path)}
            className="p-0.5 hover:bg-gray-200 rounded"
          >
            {isExpanded ? (
              <ChevronDown className="w-3 h-3 text-gray-500" />
            ) : (
              <ChevronRight className="w-3 h-3 text-gray-500" />
            )}
          </button>
        )}
        
        {!node.isExpandable && <div className="w-4" />}
        
        {getDiffIcon()}
        
        <span className="text-gray-700">{node.key}:</span>
        
        {!node.isExpandable && value !== undefined && (
          <span className={cn(
            "ml-1",
            node.type === 'added' && "text-green-700",
            node.type === 'removed' && "text-red-700",
            node.type === 'modified' && "text-yellow-700",
            node.type === 'unchanged' && "text-gray-600"
          )}>
            {formatValue(value)}
          </span>
        )}
        
        {node.isExpandable && !isExpanded && (
          <span className="text-gray-500 ml-1">{formatValue(value)}</span>
        )}
      </div>
      
      {isExpanded && children && (
        <div>
          {children.map((child, index) => (
            <DiffNodeView
              key={`${child.path}-${index}`}
              node={child}
              side={side}
              level={level + 1}
              expandedPaths={expandedPaths}
              onToggleExpand={onToggleExpand}
            />
          ))}
        </div>
      )}
    </>
  );
};

export const JsonDiffViewer: React.FC<JsonDiffViewerProps> = ({ file1, file2 }) => {
  const [isFlipped, setIsFlipped] = useState(false);
  const [expandedPaths, setExpandedPaths] = useState<Set<string>>(new Set());
  const leftPanelRef = useRef<HTMLDivElement>(null);
  const rightPanelRef = useRef<HTMLDivElement>(null);
  
  // Determine which file is source and which is target based on flip state
  const sourceFile = isFlipped ? file2 : file1;
  const targetFile = isFlipped ? file1 : file2;
  
  // Check if files are identical
  const filesAreIdentical = useMemo(() => {
    return JSON.stringify(sourceFile.content) === JSON.stringify(targetFile.content);
  }, [sourceFile.content, targetFile.content]);
  
  const diffNodes = useMemo(() => {
    console.log('Creating diff tree for:', sourceFile.name, 'vs', targetFile.name);
    const nodes = createDiffTree(sourceFile.content, targetFile.content);
    console.log('Diff nodes created:', nodes.length, 'nodes');
    return nodes;
  }, [sourceFile.content, targetFile.content]);
  
  const handleToggleExpand = (path: string) => {
    setExpandedPaths(prev => {
      const next = new Set(prev);
      if (next.has(path)) {
        next.delete(path);
      } else {
        next.add(path);
      }
      return next;
    });
  };
  
  const handleFlip = () => {
    setIsFlipped(!isFlipped);
  };
  
  // Synchronized scrolling
  useEffect(() => {
    const handleLeftScroll = () => {
      if (rightPanelRef.current && leftPanelRef.current) {
        rightPanelRef.current.scrollTop = leftPanelRef.current.scrollTop;
      }
    };
    
    const handleRightScroll = () => {
      if (leftPanelRef.current && rightPanelRef.current) {
        leftPanelRef.current.scrollTop = rightPanelRef.current.scrollTop;
      }
    };
    
    const leftPanel = leftPanelRef.current;
    const rightPanel = rightPanelRef.current;
    
    if (leftPanel) leftPanel.addEventListener('scroll', handleLeftScroll);
    if (rightPanel) rightPanel.addEventListener('scroll', handleRightScroll);
    
    return () => {
      if (leftPanel) leftPanel.removeEventListener('scroll', handleLeftScroll);
      if (rightPanel) rightPanel.removeEventListener('scroll', handleRightScroll);
    };
  }, []);
  
  // Expand all modified/added/removed paths by default
  useEffect(() => {
    const pathsToExpand = new Set<string>();
    diffNodes.forEach(node => {
      if (node.type !== 'unchanged' && node.isExpandable) {
        pathsToExpand.add(node.path);
      }
    });
    setExpandedPaths(pathsToExpand);
  }, [diffNodes]);
  
  return (
    <div className="h-full flex flex-col bg-white rounded-lg shadow-sm border border-gray-200">
      <div className="flex items-center px-4 py-2 border-b border-gray-200 bg-gray-50">
        <h3 className="text-sm font-medium text-gray-700 mr-4">Comparing Files</h3>
        <button
          onClick={handleFlip}
          className="flex items-center gap-2 px-3 py-1 text-xs font-medium text-gray-600 hover:text-gray-800 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
          title="Switch source and target files"
        >
          <ArrowLeftRight className="w-3 h-3" />
          Switch Files
        </button>
      </div>
      
      <div className="flex border-b border-gray-200">
        <div className="flex-1 px-4 py-2 bg-blue-50 border-r border-gray-200">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-blue-700">
              {sourceFile.name}
            </span>
            <span className="text-xs text-blue-600 px-2 py-0.5 bg-blue-100 rounded">
              Source
            </span>
          </div>
        </div>
        <div className="flex-1 px-4 py-2 bg-purple-50">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-purple-700">
              {targetFile.name}
            </span>
            <span className="text-xs text-purple-600 px-2 py-0.5 bg-purple-100 rounded">
              Target
            </span>
          </div>
        </div>
      </div>
      
      <div className="flex items-center justify-center px-4 py-2 bg-gray-50 border-b border-gray-200 text-xs">
        <div className="flex items-center gap-6 text-gray-600">
          <div className="flex items-center gap-1">
            <Plus className="w-3 h-3 text-green-600" />
            <span>Added</span>
          </div>
          <div className="flex items-center gap-1">
            <Minus className="w-3 h-3 text-red-600" />
            <span>Removed</span>
          </div>
          <div className="flex items-center gap-1">
            <Edit2 className="w-3 h-3 text-yellow-600" />
            <span>Modified</span>
          </div>
        </div>
      </div>
      
      <div className="flex-1 flex overflow-hidden">
        {filesAreIdentical ? (
          <div className="flex-1 flex items-center justify-center">
            <div className="text-center">
              <div className="mb-4">
                <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto">
                  <Check className="w-8 h-8 text-gray-400" />
                </div>
              </div>
              <h3 className="text-lg font-medium text-gray-700 mb-2">Files are identical</h3>
              <p className="text-sm text-gray-500 mb-4">
                The selected files have the same content
              </p>
              <div className="text-xs text-gray-400 space-y-1">
                <div>File 1: {sourceFile.name}</div>
                <div>File 2: {targetFile.name}</div>
              </div>
            </div>
          </div>
        ) : (
          <>
            <div 
              ref={leftPanelRef}
              className="flex-1 overflow-auto border-r border-gray-200"
            >
              <div className="py-2">
                {diffNodes.map((node, index) => (
                  <DiffNodeView
                    key={`left-${node.path}-${index}`}
                    node={node}
                    side="left"
                    level={0}
                    expandedPaths={expandedPaths}
                    onToggleExpand={handleToggleExpand}
                  />
                ))}
              </div>
            </div>
            
            <div 
              ref={rightPanelRef}
              className="flex-1 overflow-auto"
            >
              <div className="py-2">
                {diffNodes.map((node, index) => (
                  <DiffNodeView
                    key={`right-${node.path}-${index}`}
                    node={node}
                    side="right"
                    level={0}
                    expandedPaths={expandedPaths}
                    onToggleExpand={handleToggleExpand}
                  />
                ))}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};