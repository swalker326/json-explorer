import React, { useState, useMemo } from 'react';
import { ChevronRight, ChevronDown, Copy, X } from 'lucide-react';
import { JsonFile } from '../types';
import { useStore } from '../store';
import { cn } from '../utils';

interface JsonViewerProps {
  file: JsonFile;
}

interface JsonNodeProps {
  keyName: string;
  value: any;
  level: number;
  searchQuery: string;
  path: string;
}

const JsonNode: React.FC<JsonNodeProps> = ({ keyName, value, level, searchQuery, path }) => {
  const [isExpanded, setIsExpanded] = useState(level < 2);
  
  const isHighlighted = useMemo(() => {
    if (!searchQuery) return false;
    const query = searchQuery.toLowerCase();
    return keyName.toLowerCase().includes(query) || 
           (typeof value === 'string' && value.toLowerCase().includes(query)) ||
           (typeof value === 'number' && value.toString().includes(query));
  }, [keyName, value, searchQuery]);
  
  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
  };
  
  const getValueType = (val: any): string => {
    if (val === null) return 'null';
    if (Array.isArray(val)) return 'array';
    return typeof val;
  };
  
  const valueType = getValueType(value);
  const isExpandable = valueType === 'object' || valueType === 'array';
  
  const renderValue = () => {
    switch (valueType) {
      case 'string':
        return <span className="text-green-600">"{value}"</span>;
      case 'number':
        return <span className="text-blue-600">{value}</span>;
      case 'boolean':
        return <span className="text-purple-600">{value.toString()}</span>;
      case 'null':
        return <span className="text-gray-500">null</span>;
      case 'array':
        if (!isExpanded) {
          return <span className="text-gray-500">[{value.length} items]</span>;
        }
        return null;
      case 'object':
        if (!isExpanded) {
          const keys = Object.keys(value);
          return <span className="text-gray-500">{`{${keys.length} keys}`}</span>;
        }
        return null;
      default:
        return <span className="text-gray-600">{String(value)}</span>;
    }
  };
  
  return (
    <div className="font-mono text-sm">
      <div 
        className={cn(
          "flex items-center gap-1 py-0.5 hover:bg-gray-50 rounded px-1 group",
          isHighlighted && "bg-yellow-100 hover:bg-yellow-150"
        )}
        style={{ marginLeft: `${level * 16}px` }}
      >
        {isExpandable && (
          <button
            onClick={() => setIsExpanded(!isExpanded)}
            className="p-0.5 hover:bg-gray-200 rounded"
          >
            {isExpanded ? (
              <ChevronDown className="w-3 h-3 text-gray-500" />
            ) : (
              <ChevronRight className="w-3 h-3 text-gray-500" />
            )}
          </button>
        )}
        
        {!isExpandable && <div className="w-4" />}
        
        <span className="text-gray-700">{keyName}:</span>
        
        {renderValue()}
        
        <button
          onClick={() => copyToClipboard(path)}
          className="ml-auto opacity-0 group-hover:opacity-100 p-0.5 hover:bg-gray-200 rounded"
          title="Copy path"
        >
          <Copy className="w-3 h-3 text-gray-500" />
        </button>
      </div>
      
      {isExpandable && isExpanded && (
        <div>
          {valueType === 'array' ? (
            value.map((item: any, index: number) => (
              <JsonNode
                key={index}
                keyName={`[${index}]`}
                value={item}
                level={level + 1}
                searchQuery={searchQuery}
                path={`${path}[${index}]`}
              />
            ))
          ) : (
            Object.entries(value).map(([key, val]) => (
              <JsonNode
                key={key}
                keyName={key}
                value={val}
                level={level + 1}
                searchQuery={searchQuery}
                path={`${path}.${key}`}
              />
            ))
          )}
        </div>
      )}
    </div>
  );
};

export const JsonViewer: React.FC<JsonViewerProps> = ({ file }) => {
  const { searchQuery } = useStore();
  
  return (
    <div className="h-full flex flex-col bg-white rounded-lg shadow-sm border border-gray-200">
      <div className="px-4 py-2 border-b border-gray-200 bg-gray-50">
        <h3 className="text-sm font-medium text-gray-700">{file.name}</h3>
      </div>
      
      <div className="flex-1 overflow-auto p-4">
        {typeof file.content === 'object' ? (
          Object.entries(file.content).map(([key, value]) => (
            <JsonNode
              key={key}
              keyName={key}
              value={value}
              level={0}
              searchQuery={searchQuery}
              path={key}
            />
          ))
        ) : (
          <JsonNode
            keyName="root"
            value={file.content}
            level={0}
            searchQuery={searchQuery}
            path="root"
          />
        )}
      </div>
    </div>
  );
};