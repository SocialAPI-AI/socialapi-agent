import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toolNames, fieldNames } from '../scripts/snapshot-tools.mjs';

const GO = `
func registerAccountTools(server *mcp.Server) {
	addTool(server, &mcp.Tool{
		Name:        "social_api_list_accounts",
		Description: "List all connected social media accounts.",
	}, listAccounts)

	addTool(server, &mcp.Tool{
		Name: "social_api_update_account_permissions",
		Description: "Replace the permissions " +
			"of a connected account.",
	}, updatePermissions)
}

func addTool[In, Out any](s *mcp.Server, t *mcp.Tool, h mcp.ToolHandlerFor[In, Out]) {}
`;

test('reads every addTool registration, including a Name on its own line', () => {
  assert.deepEqual(toolNames(GO), ['social_api_list_accounts', 'social_api_update_account_permissions']);
});

test('fails loudly when a registration does not match the pattern', () => {
  assert.throws(() => toolNames('addTool(server, toolDef, handler)'), /update the pattern/);
});

test('reads platformTool registrations next to addTool ones, and skips the definition of platformTool', () => {
  const go = `${GO}
func platformTool[In, Out any](server *mcp.Server, name, title, desc string, call func(in In) (Out, error)) {}

func registerXTools(server *mcp.Server) {
	platformTool(server, "social_api_list_x_posts", "List X Posts",
		"Read public posts on X.", listXPosts)
	platformTool(server,
		"social_api_mute_x_user", "Mute X User", "Mute an X user.", muteXUser)
}
`;
  assert.deepEqual(toolNames(go).sort(), [
    'social_api_list_accounts', 'social_api_list_x_posts', 'social_api_mute_x_user', 'social_api_update_account_permissions',
  ]);
});

test('fails loudly when the name of a platformTool call is not plain text', () => {
  assert.throws(() => toolNames('platformTool(server, toolName, "Title", "Description.", handler)'), /update the pattern/);
  assert.throws(() => toolNames('platformTool(server, "social_api_"+name, "Title", "Description.", handler)'), /update the pattern/);
});

test('reads fields from json struct tags and from quoted literals that start with a tool verb', () => {
  const go = `
type CreatePostInput struct {
	PublishNow bool \`json:"publish_now,omitempty"\`
	RetryAfter int  \`json:"retry_after_seconds"\`
	Text       string \`json:"text"\`
}
var platformData = map[string]any{"reply_control": "everyone", "reply_settings": x, "publish_at": t}
msg := "get_constraints first"
name := "Reply_control"
`;
  assert.deepEqual(fieldNames(go), ['publish_at', 'publish_now', 'reply_control', 'reply_settings', 'retry_after_seconds']);
});
