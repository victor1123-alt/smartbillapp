import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Alert,
  TextInput,
} from 'react-native';
import ApiService from '../../services/ApiService';

interface ApiTool {
  id: string;
  name: string;
  description: string;
  endpoint: string;
  method: 'GET' | 'POST';
  parameters: string[];
}

const APIToolsScreen: React.FC = () => {
  const [tools, setTools] = useState<ApiTool[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedTool, setSelectedTool] = useState<ApiTool | null>(null);
  const [parameters, setParameters] = useState<Record<string, string>>({});
  const [response, setResponse] = useState<string>('');
  const [executing, setExecuting] = useState(false);

  const loadApiTools = async () => {
    try {
      const data = await ApiService.getAPITools();
      setTools(data);
    } catch (error) {
      console.error('Load API tools error:', error);
      Alert.alert('Error', 'Failed to load API tools');
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadApiTools();
    setRefreshing(false);
  };

  useEffect(() => {
    loadApiTools();
  }, []);

  const handleExecuteApi = async () => {
    if (!selectedTool) return;

    // Validate required parameters
    const missingParams = selectedTool.parameters.filter(param => !parameters[param]);
    if (missingParams.length > 0) {
      Alert.alert('Error', `Please fill in: ${missingParams.join(', ')}`);
      return;
    }

    setExecuting(true);
    setResponse('');

    try {
      let result;
      if (selectedTool.method === 'GET') {
        // For GET requests, append parameters to URL
        const queryString = new URLSearchParams(parameters).toString();
        const url = `${selectedTool.endpoint}?${queryString}`;
        result = await ApiService.callApi(url, 'GET');
      } else {
        // For POST requests, send parameters in body
        result = await ApiService.callApi(selectedTool.endpoint, 'POST', parameters);
      }

      setResponse(JSON.stringify(result, null, 2));
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error occurred';
      console.error('API execution error:', error);
      setResponse(`Error: ${message}`);
    } finally {
      setExecuting(false);
    }
  };

  const handleToolSelect = (tool: ApiTool) => {
    setSelectedTool(tool);
    setParameters({});
    setResponse('');
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <Text>Loading API tools...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.scrollView}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        {/* API Tools List */}
        <View style={styles.toolsSection}>
          <Text style={styles.sectionTitle}>Available API Tools</Text>
          {tools.length > 0 ? (
            tools.map((tool) => (
              <TouchableOpacity
                key={tool.id}
                style={[
                  styles.toolCard,
                  selectedTool?.id === tool.id && styles.toolCardSelected,
                ]}
                onPress={() => handleToolSelect(tool)}
              >
                <View style={styles.toolHeader}>
                  <Text style={styles.toolName}>{tool.name}</Text>
                  <View style={[styles.methodBadge, { backgroundColor: getMethodColor(tool.method) }]}>
                    <Text style={styles.methodText}>{tool.method}</Text>
                  </View>
                </View>
                <Text style={styles.toolDescription}>{tool.description}</Text>
                <Text style={styles.toolEndpoint}>{tool.endpoint}</Text>
              </TouchableOpacity>
            ))
          ) : (
            <View style={styles.emptyState}>
              <Text style={styles.emptyIcon}>🔧</Text>
              <Text style={styles.emptyTitle}>No API Tools Available</Text>
              <Text style={styles.emptyText}>
                API tools will be available once configured by administrators
              </Text>
            </View>
          )}
        </View>

        {/* API Tester */}
        {selectedTool && (
          <View style={styles.testerSection}>
            <Text style={styles.sectionTitle}>API Tester</Text>
            <View style={styles.selectedToolInfo}>
              <Text style={styles.selectedToolName}>{selectedTool.name}</Text>
              <Text style={styles.selectedToolEndpoint}>{selectedTool.endpoint}</Text>
            </View>

            {/* Parameters */}
            {selectedTool.parameters.length > 0 && (
              <View style={styles.parametersSection}>
                <Text style={styles.parametersTitle}>Parameters</Text>
                {selectedTool.parameters.map((param) => (
                  <View key={param} style={styles.parameterField}>
                    <Text style={styles.parameterLabel}>{param}</Text>
                    <TextInput
                      style={styles.parameterInput}
                      value={parameters[param] || ''}
                     onChangeText={(text) => setParameters({ ...parameters, [param]: text })}
                      placeholder={`Enter ${param}`}
                    />
                  </View>
                ))}
              </View>
            )}

            {/* Execute Button */}
            <TouchableOpacity
              style={[styles.executeButton, executing && styles.buttonDisabled]}
              onPress={handleExecuteApi}
              disabled={executing}
            >
              <Text style={styles.executeButtonText}>
                {executing ? 'Executing...' : 'Execute API'}
              </Text>
            </TouchableOpacity>

            {/* Response */}
            {response && (
              <View style={styles.responseSection}>
                <Text style={styles.responseTitle}>Response</Text>
                <ScrollView style={styles.responseContainer}>
                  <Text style={styles.responseText}>{response}</Text>
                </ScrollView>
              </View>
            )}
          </View>
        )}

        {/* Documentation */}
        <View style={styles.docsSection}>
          <Text style={styles.sectionTitle}>API Documentation</Text>
          <View style={styles.docItem}>
            <Text style={styles.docTitle}>Authentication</Text>
            <Text style={styles.docText}>
              All API requests require authentication via Bearer token in the Authorization header.
            </Text>
          </View>
          <View style={styles.docItem}>
            <Text style={styles.docTitle}>Rate Limiting</Text>
            <Text style={styles.docText}>
              API requests are limited to 100 requests per minute per user.
            </Text>
          </View>
          <View style={styles.docItem}>
            <Text style={styles.docTitle}>Response Format</Text>
            <Text style={styles.docText}>
              All responses are returned in JSON format with a standard structure.
            </Text>
          </View>
        </View>
      </ScrollView>
    </View>
  );
};

const getMethodColor = (method: string) => {
  switch (method) {
    case 'GET':
      return '#10b981';
    case 'POST':
      return '#f59e0b';
    case 'PUT':
      return '#3b82f6';
    case 'DELETE':
      return '#ef4444';
    default:
      return '#6b7280';
  }
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#eef6ff',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#eef6ff',
  },
  scrollView: {
    flex: 1,
  },
  toolsSection: {
    padding: 20,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#0b3b8f',
    marginBottom: 16,
  },
  toolCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  toolCardSelected: {
    borderColor: '#0b3b8f',
    backgroundColor: '#eaf4ff',
  },
  toolHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  toolName: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#111827',
    flex: 1,
  },
  methodBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  methodText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },
  toolDescription: {
    fontSize: 14,
    color: '#6b7280',
    marginBottom: 4,
  },
  toolEndpoint: {
    fontSize: 12,
    color: '#9ca3af',
    fontFamily: 'monospace',
  },
  emptyState: {
    alignItems: 'center',
    padding: 40,
  },
  emptyIcon: {
    fontSize: 48,
    marginBottom: 16,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#0b3b8f',
    marginBottom: 8,
  },
  emptyText: {
    fontSize: 16,
    color: '#6b7280',
    textAlign: 'center',
  },
  testerSection: {
    backgroundColor: '#fff',
    marginHorizontal: 20,
    marginBottom: 20,
    borderRadius: 12,
    padding: 20,
  },
  selectedToolInfo: {
    marginBottom: 20,
  },
  selectedToolName: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#0b3b8f',
    marginBottom: 4,
  },
  selectedToolEndpoint: {
    fontSize: 14,
    color: '#6b7280',
    fontFamily: 'monospace',
  },
  parametersSection: {
    marginBottom: 20,
  },
  parametersTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 12,
  },
  parameterField: {
    marginBottom: 12,
  },
  parameterLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 4,
  },
  parameterInput: {
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    backgroundColor: '#fff',
  },
  executeButton: {
    backgroundColor: '#0b3b8f',
    borderRadius: 8,
    padding: 16,
    alignItems: 'center',
    marginBottom: 20,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  executeButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  responseSection: {
    borderTopWidth: 1,
    borderTopColor: '#e5e7eb',
    paddingTop: 20,
  },
  responseTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 12,
  },
  responseContainer: {
    maxHeight: 200,
    backgroundColor: '#f8f9fa',
    borderRadius: 8,
    padding: 12,
  },
  responseText: {
    fontSize: 12,
    fontFamily: 'monospace',
    color: '#111827',
  },
  docsSection: {
    backgroundColor: '#fff',
    marginHorizontal: 20,
    marginBottom: 20,
    borderRadius: 12,
    padding: 20,
  },
  docItem: {
    marginBottom: 16,
  },
  docTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#0b3b8f',
    marginBottom: 4,
  },
  docText: {
    fontSize: 14,
    color: '#6b7280',
    lineHeight: 20,
  },
});

export default APIToolsScreen;
