{{/* Expand the name of the chart. */}}
{{- define "ventureguide.name" -}}
{{- default .Chart.Name .Values.nameOverride | trunc 63 | trimSuffix "-" }}
{{- end }}

{{/* Create a default fully qualified app name. */}}
{{- define "ventureguide.fullname" -}}
{{- if .Values.fullnameOverride }}
{{- .Values.fullnameOverride | trunc 63 | trimSuffix "-" }}
{{- else }}
{{- $name := default .Chart.Name .Values.nameOverride }}
{{- printf "%s" $name | trunc 63 | trimSuffix "-" }}
{{- end }}
{{- end }}

{{/* Render an immutable application image when a digest is provided. */}}
{{- define "ventureguide.appImage" -}}
{{- if .Values.image.digest -}}
{{- printf "%s@%s" .Values.image.repository .Values.image.digest -}}
{{- else -}}
{{- printf "%s:%s" .Values.image.repository (default .Chart.AppVersion .Values.image.tag) -}}
{{- end -}}
{{- end }}

{{/* Render an immutable ML image when a digest is provided. */}}
{{- define "ventureguide.mlImage" -}}
{{- if .Values.ml.image.digest -}}
{{- printf "%s@%s" .Values.ml.image.repository .Values.ml.image.digest -}}
{{- else -}}
{{- printf "%s:%s" .Values.ml.image.repository (default .Chart.AppVersion .Values.ml.image.tag) -}}
{{- end -}}
{{- end }}

{{/* Resolve per-workload service accounts while honoring explicit overrides. */}}
{{- define "ventureguide.serviceAccountName" -}}
{{- $root := index . 0 -}}
{{- $component := index . 1 -}}
{{- $account := index $root.Values.serviceAccounts $component -}}
{{- default (printf "%s-%s" (include "ventureguide.fullname" $root) $component) $account.name -}}
{{- end }}
