// Entry point loaded by the harness. The logic and its tests live in plugin.js.
import * as McpClient from '@deepseek-ai/dsh-mcp-client'
import { createPlugin } from './plugin.js'

export const { name, inject, apply } = createPlugin(McpClient)
