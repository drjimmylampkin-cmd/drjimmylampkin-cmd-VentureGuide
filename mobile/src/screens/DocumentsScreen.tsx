import React, { useEffect, useMemo, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Alert,
  Linking,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { api, WEB_BASE_URL } from "../shared/api";
import { FileService } from "../platform/fileAccess";
import { useThemePreference, type Palette } from "../shared/theme";
import type {
  DocumentTemplate,
  DocumentField,
  GeneratedDocument,
} from "../shared/types";

const CATEGORY_COLORS: Record<string, string> = {
  Formation: "#3b82f6",
  Legal: "#8b5cf6",
  Employment: "#10b981",
  Compliance: "#f59e0b",
  Planning: "#ef4444",
  Contracts: "#0ea5e9",
  Finance: "#14b8a6",
  Operations: "#f97316",
};

export default function DocumentsScreen() {
  const { palette } = useThemePreference();
  const styles = useMemo(() => createStyles(palette), [palette]);
  const [templates, setTemplates] = useState<DocumentTemplate[]>([]);
  const [loadingTemplates, setLoadingTemplates] = useState(true);
  const [selectedTemplate, setSelectedTemplate] =
    useState<DocumentTemplate | null>(null);
  const [formValues, setFormValues] = useState<Record<string, string>>({});
  const [generatedDoc, setGeneratedDoc] = useState<GeneratedDocument | null>(
    null,
  );
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function loadTemplates() {
      try {
        const response = await api.get<{ data: DocumentTemplate[] }>(
          "/api/documents/types",
        );
        setTemplates(response.data);
        setError(null);
      } catch (loadError) {
        const message =
          loadError instanceof Error
            ? loadError.message
            : "Unable to load templates right now.";
        setError(message);
      } finally {
        setLoadingTemplates(false);
      }
    }

    void loadTemplates();
  }, []);

  const updateFieldValue = (fieldName: string, value: string) => {
    setFormValues((current) => ({ ...current, [fieldName]: value }));
  };

  const handleChooseTemplate = (template: DocumentTemplate) => {
    setSelectedTemplate(template);
    setGeneratedDoc(null);
    setFormValues({});
    setError(null);
  };

  const handleGenerate = async () => {
    if (!selectedTemplate) return;

    setGenerating(true);
    setError(null);

    try {
      const response = await api.post<{ data: GeneratedDocument }>(
        "/api/documents/generate",
        {
          templateSlug: selectedTemplate.slug,
          inputs: formValues,
        },
      );
      setGeneratedDoc(response.data);
    } catch (generationError) {
      const message =
        generationError instanceof Error
          ? generationError.message
          : "Failed to generate document.";
      setError(message);
      Alert.alert("Document generation failed", message);
    } finally {
      setGenerating(false);
    }
  };

  const handleShareDocument = async () => {
    if (!generatedDoc) return;

    try {
      const directory = FileService.getFormationDocumentsPath();
      await FileService.ensureDirectoryExists(directory);
      const filename = FileService.generateFilename(
        generatedDoc.title.replace(/[^a-zA-Z0-9_-]/g, "_").toLowerCase(),
        "txt",
      );
      const filePath = `${directory}${filename}`;
      await FileService.writeFile(filePath, generatedDoc.content);
      await FileService.shareFile(filePath);
    } catch (shareError) {
      const message =
        shareError instanceof Error
          ? shareError.message
          : "Could not share the generated file.";
      Alert.alert("Share failed", message);
    }
  };

  const openWebGenerator = async () => {
    await Linking.openURL(`${WEB_BASE_URL}/documents`);
  };

  const renderField = (field: DocumentField) => {
    if (field.type === "select") {
      return (
        <View style={styles.optionsWrap}>
          {(field.options ?? []).map((option) => {
            const isSelected = formValues[field.name] === option;
            return (
              <TouchableOpacity
                key={option}
                style={[
                  styles.optionChip,
                  isSelected && styles.optionChipSelected,
                ]}
                onPress={() => updateFieldValue(field.name, option)}
              >
                <Text
                  style={[
                    styles.optionText,
                    isSelected && styles.optionTextSelected,
                  ]}
                >
                  {option}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      );
    }

    return (
      <TextInput
        style={[styles.input, field.type === "textarea" && styles.textarea]}
        placeholder={field.placeholder || field.label}
        placeholderTextColor={palette.muted}
        value={formValues[field.name] || ""}
        onChangeText={(value) => updateFieldValue(field.name, value)}
        multiline={field.type === "textarea"}
      />
    );
  };

  if (loadingTemplates) {
    return (
      <View style={styles.centeredState}>
        <ActivityIndicator size="large" color={palette.accent} />
        <Text style={styles.stateText}>Loading document templates…</Text>
      </View>
    );
  }

  if (generatedDoc) {
    return (
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
      >
        <Text style={styles.heading}>{generatedDoc.title}</Text>
        <Text style={styles.subheading}>
          Your document is ready. Review it, then save or share a copy.
        </Text>

        <View style={styles.generatedCard}>
          <Text style={styles.generatedContent}>{generatedDoc.content}</Text>
        </View>

        <TouchableOpacity
          style={styles.primaryButton}
          onPress={handleShareDocument}
        >
          <Ionicons name="share-social-outline" size={18} color="#fff" />
          <Text style={styles.primaryButtonText}>Save & Share</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.secondaryButton}
          onPress={() => {
            setGeneratedDoc(null);
            setSelectedTemplate(null);
          }}
        >
          <Text style={styles.secondaryButtonText}>
            Generate another document
          </Text>
        </TouchableOpacity>
      </ScrollView>
    );
  }

  if (selectedTemplate) {
    return (
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
      >
        <TouchableOpacity
          style={styles.backLink}
          onPress={() => setSelectedTemplate(null)}
        >
          <Ionicons name="arrow-back" size={18} color={palette.accent} />
          <Text style={styles.backLinkText}>Back to templates</Text>
        </TouchableOpacity>

        <Text style={styles.heading}>{selectedTemplate.name}</Text>
        <Text style={styles.subheading}>{selectedTemplate.description}</Text>

        {selectedTemplate.proOnly === "true" && (
          <View style={styles.noticeCard}>
            <Ionicons
              name="sparkles-outline"
              size={18}
              color={palette.accent}
            />
            <Text style={styles.noticeText}>
              This template may require a Pro subscription depending on your
              account.
            </Text>
          </View>
        )}

        {selectedTemplate.inputFields.map((field) => (
          <View key={field.name} style={styles.fieldBlock}>
            <Text style={styles.fieldLabel}>
              {field.label}
              {field.required ? " *" : ""}
            </Text>
            {renderField(field)}
          </View>
        ))}

        {error && <Text style={styles.errorText}>{error}</Text>}

        <TouchableOpacity
          style={styles.primaryButton}
          onPress={() => void handleGenerate()}
          disabled={generating}
        >
          {generating ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <>
              <Ionicons name="document-text-outline" size={18} color="#fff" />
              <Text style={styles.primaryButtonText}>Generate Document</Text>
            </>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.secondaryButton}
          onPress={() => void openWebGenerator()}
        >
          <Text style={styles.secondaryButtonText}>
            Open the full web generator
          </Text>
        </TouchableOpacity>
      </ScrollView>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.heading}>Document Templates</Text>
      <Text style={styles.subheading}>
        Generate practical business documents on mobile, then save or share
        them.
      </Text>

      {error && (
        <View style={styles.noticeCard}>
          <Ionicons
            name="alert-circle-outline"
            size={18}
            color={palette.accent}
          />
          <Text style={styles.noticeText}>
            {error}. You can still open the full document generator on the web.
          </Text>
        </View>
      )}

      {templates.map((doc) => {
        const categoryColor = CATEGORY_COLORS[doc.category] ?? palette.accent;

        return (
          <TouchableOpacity
            key={doc.slug}
            style={styles.card}
            onPress={() => handleChooseTemplate(doc)}
            accessibilityLabel={`Generate ${doc.name}`}
          >
            <View style={styles.cardHeader}>
              <View
                style={[
                  styles.iconContainer,
                  { backgroundColor: `${categoryColor}20` },
                ]}
              >
                <Ionicons
                  name="document-text-outline"
                  size={22}
                  color={categoryColor}
                />
              </View>
              <View style={styles.cardInfo}>
                <Text style={styles.cardTitle}>{doc.name}</Text>
                <View style={styles.metaRow}>
                  <View
                    style={[
                      styles.badge,
                      { backgroundColor: `${categoryColor}20` },
                    ]}
                  >
                    <Text style={[styles.badgeText, { color: categoryColor }]}>
                      {doc.category}
                    </Text>
                  </View>
                  {doc.proOnly === "true" && (
                    <View style={styles.proBadge}>
                      <Text style={styles.proBadgeText}>Pro</Text>
                    </View>
                  )}
                </View>
              </View>
              <Ionicons
                name="chevron-forward"
                size={18}
                color={palette.muted}
              />
            </View>
            <Text style={styles.cardDescription}>{doc.description}</Text>
          </TouchableOpacity>
        );
      })}

      <TouchableOpacity
        style={styles.secondaryButton}
        onPress={() => void openWebGenerator()}
      >
        <Text style={styles.secondaryButtonText}>
          Open the full web generator
        </Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const createStyles = (palette: Palette) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: palette.background,
    },
    content: {
      padding: 16,
      paddingBottom: 32,
    },
    centeredState: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
      backgroundColor: palette.background,
      padding: 24,
    },
    stateText: {
      marginTop: 12,
      color: palette.subtext,
      fontSize: 14,
    },
    heading: {
      fontSize: 24,
      fontWeight: "bold",
      color: palette.text,
      marginBottom: 8,
    },
    subheading: {
      fontSize: 14,
      color: palette.subtext,
      marginBottom: 20,
      lineHeight: 20,
    },
    noticeCard: {
      flexDirection: "row",
      gap: 8,
      backgroundColor: palette.surface,
      borderColor: palette.border,
      borderWidth: 1,
      borderRadius: 12,
      padding: 12,
      marginBottom: 16,
    },
    noticeText: {
      flex: 1,
      fontSize: 13,
      lineHeight: 18,
      color: palette.subtext,
    },
    card: {
      backgroundColor: palette.surface,
      borderRadius: 12,
      padding: 16,
      marginBottom: 12,
      borderWidth: 1,
      borderColor: palette.border,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.05,
      shadowRadius: 4,
      elevation: 2,
    },
    cardHeader: {
      flexDirection: "row",
      alignItems: "center",
      marginBottom: 8,
    },
    iconContainer: {
      width: 44,
      height: 44,
      borderRadius: 10,
      alignItems: "center",
      justifyContent: "center",
      marginRight: 12,
    },
    cardInfo: {
      flex: 1,
    },
    cardTitle: {
      fontSize: 15,
      fontWeight: "700",
      color: palette.text,
      marginBottom: 4,
    },
    cardDescription: {
      fontSize: 13,
      color: palette.subtext,
      lineHeight: 19,
    },
    metaRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      flexWrap: "wrap",
    },
    badge: {
      alignSelf: "flex-start",
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderRadius: 6,
    },
    badgeText: {
      fontSize: 11,
      fontWeight: "600",
    },
    proBadge: {
      backgroundColor: palette.accentSoft,
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderRadius: 6,
    },
    proBadgeText: {
      fontSize: 11,
      fontWeight: "700",
      color: palette.accent,
    },
    backLink: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      marginBottom: 12,
    },
    backLinkText: {
      color: palette.accent,
      fontWeight: "600",
    },
    fieldBlock: {
      marginBottom: 14,
    },
    fieldLabel: {
      fontSize: 13,
      fontWeight: "600",
      color: palette.text,
      marginBottom: 6,
    },
    input: {
      backgroundColor: palette.surface,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: palette.border,
      paddingHorizontal: 12,
      paddingVertical: 10,
      color: palette.text,
    },
    textarea: {
      minHeight: 96,
      textAlignVertical: "top",
    },
    optionsWrap: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 8,
    },
    optionChip: {
      paddingHorizontal: 10,
      paddingVertical: 8,
      borderWidth: 1,
      borderColor: palette.border,
      borderRadius: 999,
      backgroundColor: palette.surface,
    },
    optionChipSelected: {
      backgroundColor: palette.accentSoft,
      borderColor: palette.accent,
    },
    optionText: {
      color: palette.subtext,
      fontSize: 12,
      fontWeight: "600",
    },
    optionTextSelected: {
      color: palette.accent,
    },
    errorText: {
      color: palette.danger,
      marginBottom: 12,
      fontSize: 13,
    },
    primaryButton: {
      marginTop: 8,
      backgroundColor: palette.accent,
      borderRadius: 10,
      paddingVertical: 14,
      alignItems: "center",
      justifyContent: "center",
      flexDirection: "row",
      gap: 8,
    },
    primaryButtonText: {
      color: "#fff",
      fontSize: 15,
      fontWeight: "700",
    },
    secondaryButton: {
      marginTop: 12,
      borderRadius: 10,
      paddingVertical: 14,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 1,
      borderColor: palette.border,
      backgroundColor: palette.surface,
    },
    secondaryButtonText: {
      color: palette.text,
      fontSize: 14,
      fontWeight: "600",
    },
    generatedCard: {
      backgroundColor: palette.surface,
      borderWidth: 1,
      borderColor: palette.border,
      borderRadius: 12,
      padding: 14,
      marginBottom: 12,
    },
    generatedContent: {
      color: palette.text,
      lineHeight: 20,
      fontSize: 13,
    },
  });
