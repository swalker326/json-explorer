use serde::{Deserialize, Serialize};
use std::fs;
use std::path::Path;
use walkdir::WalkDir;

#[derive(Debug, Serialize, Deserialize)]
pub struct FileNode {
    name: String,
    path: String,
    is_dir: bool,
    children: Option<Vec<FileNode>>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct JsonFile {
    path: String,
    name: String,
    content: serde_json::Value,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct SearchMatch {
    path: Vec<String>,
    key: String,
    value: serde_json::Value,
    line_number: usize,
    context_before: Vec<String>,
    context_after: Vec<String>,
    match_type: String, // "key" or "value"
}

#[derive(Debug, Serialize, Deserialize)]
pub struct FileSearchResult {
    file_path: String,
    file_name: String,
    matches: Vec<SearchMatch>,
    total_matches: usize,
}

#[tauri::command]
fn read_directory(dir_path: String) -> Result<Vec<FileNode>, String> {
    println!("Reading directory: {}", dir_path);
    let path = Path::new(&dir_path);
    
    if !path.exists() {
        return Err(format!("Directory does not exist: {}", dir_path));
    }
    
    if !path.is_dir() {
        return Err(format!("Path is not a directory: {}", dir_path));
    }
    
    let mut nodes = Vec::new();
    
    let entries = fs::read_dir(path).map_err(|e| format!("Failed to read directory: {}", e))?;
    
    for entry in entries {
        let entry = entry.map_err(|e| format!("Failed to read entry: {}", e))?;
        let metadata = entry.metadata().map_err(|e| format!("Failed to read metadata: {}", e))?;
        let file_name = entry.file_name().to_string_lossy().to_string();
        let file_path = entry.path().to_string_lossy().to_string();
        
        // Don't skip hidden files - we want to show them
        
        let node = FileNode {
            name: file_name.clone(),
            path: file_path.clone(),
            is_dir: metadata.is_dir(),
            children: if metadata.is_dir() {
                Some(Vec::new())
            } else {
                None
            },
        };
        
        // Include directories and all files (not just .json)
        // This allows files without extensions that might contain JSON
        if metadata.is_dir() || metadata.is_file() {
            nodes.push(node);
        }
    }
    
    nodes.sort_by(|a, b| {
        match (a.is_dir, b.is_dir) {
            (true, false) => std::cmp::Ordering::Less,
            (false, true) => std::cmp::Ordering::Greater,
            _ => a.name.cmp(&b.name),
        }
    });
    
    println!("Found {} items in directory", nodes.len());
    Ok(nodes)
}

#[tauri::command]
fn read_json_file(file_path: String) -> Result<JsonFile, String> {
    let path = Path::new(&file_path);
    
    if !path.exists() {
        return Err("File does not exist".to_string());
    }
    
    let content = fs::read_to_string(path).map_err(|e| e.to_string())?;
    let json_value: serde_json::Value = serde_json::from_str(&content)
        .map_err(|e| format!("Failed to parse JSON: {}", e))?;
    
    let file_name = path.file_name()
        .and_then(|n| n.to_str())
        .unwrap_or("unknown.json")
        .to_string();
    
    Ok(JsonFile {
        path: file_path,
        name: file_name,
        content: json_value,
    })
}

#[tauri::command]
fn find_json_files(dir_path: String) -> Result<Vec<String>, String> {
    let mut json_files = Vec::new();
    
    for entry in WalkDir::new(&dir_path)
        .into_iter()
        .filter_map(|e| e.ok())
    {
        let path = entry.path();
        if path.is_file() {
            if let Some(extension) = path.extension() {
                if extension == "json" {
                    json_files.push(path.to_string_lossy().to_string());
                }
            }
        }
    }
    
    Ok(json_files)
}

#[tauri::command]
fn search_json_files(dir_path: String, search_query: String) -> Result<Vec<FileSearchResult>, String> {
    if search_query.is_empty() {
        return Ok(Vec::new());
    }
    
    let mut results = Vec::new();
    let query_lower = search_query.to_lowercase();
    
    // Get all JSON files in directory
    for entry in WalkDir::new(&dir_path)
        .into_iter()
        .filter_map(|e| e.ok())
    {
        let path = entry.path();
        if path.is_file() {
            // Try to read and parse as JSON
            if let Ok(content) = fs::read_to_string(path) {
                if let Ok(json_value) = serde_json::from_str::<serde_json::Value>(&content) {
                    let matches = search_in_json_with_context(&json_value, &query_lower, vec![]);
                    
                    if !matches.is_empty() {
                        let file_name = path.file_name()
                            .and_then(|n| n.to_str())
                            .unwrap_or("unknown")
                            .to_string();
                        
                        results.push(FileSearchResult {
                            file_path: path.to_string_lossy().to_string(),
                            file_name,
                            total_matches: matches.len(),
                            matches: matches.into_iter().take(10).collect(), // Limit to 10 matches per file
                        });
                    }
                }
            }
        }
    }
    
    Ok(results)
}

fn search_in_json_with_context(
    value: &serde_json::Value,
    query: &str,
    path: Vec<String>,
) -> Vec<SearchMatch> {
    let mut matches = Vec::new();
    
    match value {
        serde_json::Value::Object(map) => {
            let keys: Vec<String> = map.keys().cloned().collect();
            
            for (idx, (key, val)) in map.iter().enumerate() {
                let mut current_path = path.clone();
                current_path.push(key.clone());
                
                // Check if key matches
                if key.to_lowercase().contains(query) {
                    // Get context (surrounding keys)
                    let start_idx = idx.saturating_sub(2);
                    let end_idx = (idx + 3).min(keys.len());
                    
                    let context_before: Vec<String> = keys[start_idx..idx]
                        .iter()
                        .map(|k| format!("{}: {}", k, format_value_preview(&map[k])))
                        .collect();
                    
                    let context_after: Vec<String> = keys[(idx + 1)..end_idx]
                        .iter()
                        .map(|k| format!("{}: {}", k, format_value_preview(&map[k])))
                        .collect();
                    
                    matches.push(SearchMatch {
                        path: current_path.clone(),
                        key: key.clone(),
                        value: val.clone(),
                        line_number: idx,
                        context_before,
                        context_after,
                        match_type: "key".to_string(),
                    });
                }
                
                // Check value and recurse
                if let serde_json::Value::String(s) = val {
                    if s.to_lowercase().contains(query) {
                        let start_idx = idx.saturating_sub(2);
                        let end_idx = (idx + 3).min(keys.len());
                        
                        let context_before: Vec<String> = keys[start_idx..idx]
                            .iter()
                            .map(|k| format!("{}: {}", k, format_value_preview(&map[k])))
                            .collect();
                        
                        let context_after: Vec<String> = keys[(idx + 1)..end_idx]
                            .iter()
                            .map(|k| format!("{}: {}", k, format_value_preview(&map[k])))
                            .collect();
                        
                        matches.push(SearchMatch {
                            path: current_path.clone(),
                            key: key.clone(),
                            value: val.clone(),
                            line_number: idx,
                            context_before,
                            context_after,
                            match_type: "value".to_string(),
                        });
                    }
                } else {
                    matches.extend(search_in_json_with_context(val, query, current_path));
                }
            }
        }
        serde_json::Value::Array(arr) => {
            for (index, val) in arr.iter().enumerate() {
                let mut current_path = path.clone();
                current_path.push(format!("[{}]", index));
                
                if let serde_json::Value::String(s) = val {
                    if s.to_lowercase().contains(query) {
                        let start_idx = index.saturating_sub(2);
                        let end_idx = (index + 3).min(arr.len());
                        
                        let context_before: Vec<String> = arr[start_idx..index]
                            .iter()
                            .enumerate()
                            .map(|(i, v)| format!("[{}]: {}", start_idx + i, format_value_preview(v)))
                            .collect();
                        
                        let context_after: Vec<String> = arr[(index + 1)..end_idx]
                            .iter()
                            .enumerate()
                            .map(|(i, v)| format!("[{}]: {}", index + 1 + i, format_value_preview(v)))
                            .collect();
                        
                        matches.push(SearchMatch {
                            path: current_path.clone(),
                            key: format!("[{}]", index),
                            value: val.clone(),
                            line_number: index,
                            context_before,
                            context_after,
                            match_type: "value".to_string(),
                        });
                    }
                } else {
                    matches.extend(search_in_json_with_context(val, query, current_path));
                }
            }
        }
        _ => {}
    }
    
    matches
}

fn format_value_preview(value: &serde_json::Value) -> String {
    match value {
        serde_json::Value::String(s) => {
            if s.len() > 50 {
                format!("\"{}...\"", &s[..47])
            } else {
                format!("\"{}\"", s)
            }
        }
        serde_json::Value::Number(n) => n.to_string(),
        serde_json::Value::Bool(b) => b.to_string(),
        serde_json::Value::Null => "null".to_string(),
        serde_json::Value::Array(a) => format!("[{} items]", a.len()),
        serde_json::Value::Object(o) => format!("{{{} fields}}", o.len()),
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .invoke_handler(tauri::generate_handler![
            read_directory,
            read_json_file,
            find_json_files,
            search_json_files
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}