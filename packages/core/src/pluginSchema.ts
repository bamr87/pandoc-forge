// GENERATED from plugins/schema/forge-plugin.schema.json — keep identical (a unit test checks). Edit the JSON, then copy.
export const pluginManifestSchema = {
  "$schema": "http://json-schema.org/draft-07/schema#",
  "$id": "https://raw.githubusercontent.com/bamr87/pandoc-forge/main/plugins/schema/forge-plugin.schema.json",
  "title": "pandoc-forge plugin manifest (forge-plugin.yml), apiVersion 1",
  "description": "A plugin is a directory with this manifest at its root. Every path is relative to that directory and may not escape it. Non-Lua filters run only when the workspace trusts the plugin.",
  "type": "object",
  "additionalProperties": false,
  "required": [
    "name",
    "version",
    "apiVersion"
  ],
  "properties": {
    "name": {
      "type": "string",
      "description": "Lowercase identifier, unique among installed plugins.",
      "pattern": "^[a-z0-9][a-z0-9-]{0,63}$"
    },
    "version": {
      "type": "string",
      "description": "Semantic version of the plugin.",
      "pattern": "^\\d+\\.\\d+\\.\\d+(-[0-9A-Za-z.-]+)?(\\+[0-9A-Za-z.-]+)?$"
    },
    "apiVersion": {
      "const": 1,
      "description": "The pandoc-forge plugin API this manifest targets. Only 1 exists."
    },
    "description": {
      "type": "string",
      "maxLength": 500
    },
    "homepage": {
      "type": "string",
      "maxLength": 500
    },
    "license": {
      "type": "string",
      "maxLength": 100
    },
    "filters": {
      "type": "array",
      "description": "Pandoc filters this plugin contributes.",
      "items": {
        "$ref": "#/definitions/filter"
      }
    },
    "profiles": {
      "type": "array",
      "description": "Pandoc defaults files (profiles) this plugin contributes.",
      "items": {
        "$ref": "#/definitions/relpath"
      }
    },
    "templates": {
      "type": "array",
      "description": "Pandoc templates or reference documents this plugin contributes.",
      "items": {
        "$ref": "#/definitions/relpath"
      }
    },
    "readers": {
      "type": "array",
      "description": "Lua custom readers (new input formats).",
      "items": {
        "$ref": "#/definitions/format"
      }
    },
    "writers": {
      "type": "array",
      "description": "Lua custom writers (new output formats).",
      "items": {
        "$ref": "#/definitions/format"
      }
    },
    "capabilities": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "exec": {
          "type": "boolean",
          "default": false,
          "description": "The plugin needs to run non-Lua filters (python, shell, json). Still requires workspace trust."
        },
        "network": {
          "type": "boolean",
          "default": false,
          "description": "A filter reaches the network. Informational; shown by doctor."
        }
      }
    }
  },
  "definitions": {
    "relpath": {
      "type": "string",
      "description": "A path relative to the plugin directory. No leading slash, no drive letter, no `..` segment.",
      "minLength": 1,
      "maxLength": 1024,
      "pattern": "^(?![/\\\\])(?![A-Za-z]:)(?!\\.\\.(?:[/\\\\]|$))(?!.*[/\\\\]\\.\\.(?:[/\\\\]|$))[^\\u0000]+$"
    },
    "filter": {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "name",
        "path"
      ],
      "properties": {
        "name": {
          "type": "string",
          "pattern": "^[a-z0-9][a-z0-9-]{0,63}$"
        },
        "path": {
          "$ref": "#/definitions/relpath"
        },
        "kind": {
          "type": "string",
          "enum": [
            "lua",
            "json",
            "python",
            "shell"
          ],
          "default": "lua",
          "description": "lua runs inside pandoc; the others are external processes and need trust."
        },
        "description": {
          "type": "string",
          "maxLength": 500
        }
      }
    },
    "format": {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "name",
        "path"
      ],
      "properties": {
        "name": {
          "type": "string",
          "pattern": "^[a-z0-9][a-z0-9_+-]{0,63}$"
        },
        "path": {
          "allOf": [
            {
              "$ref": "#/definitions/relpath"
            },
            {
              "type": "string",
              "pattern": "\\.lua$"
            }
          ],
          "description": "A Lua custom reader/writer script inside the plugin directory."
        },
        "description": {
          "type": "string",
          "maxLength": 500
        }
      }
    }
  }
} as const;
