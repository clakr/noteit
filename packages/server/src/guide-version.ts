import { guideVersion } from "@noteit/domain/guide/guide-pages.generated";
import { McpSchema, McpServer } from "effect/ai";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Predicate from "effect/Predicate";
import * as Schema from "effect/Schema";

const JsonObject = Schema.fromJsonString(Schema.Record(Schema.String, Schema.Unknown));
const decodeJsonObject = Schema.decodeUnknownOption(JsonObject);

const versionedContent = (
  content: McpSchema.CallToolResult["content"],
): McpSchema.CallToolResult["content"] =>
  content.map((block) =>
    block.type === "text"
      ? Option.match(decodeJsonObject(block.text), {
          onNone: () => block,
          onSome: (reply) => ({ ...block, text: JSON.stringify({ guideVersion, ...reply }) }),
        })
      : block,
  );

const versionedResult = (result: McpSchema.CallToolResult) =>
  new McpSchema.CallToolResult({
    ...result,
    content: versionedContent(result.content),
    ...(Predicate.isObject(result.structuredContent) && {
      structuredContent: { guideVersion, ...result.structuredContent },
    }),
  });

const decodeOutputSchema = Schema.decodeUnknownEffect(McpSchema.ToolJson);

const versionedTool = (tool: McpSchema.Tool) =>
  decodeOutputSchema(tool.outputSchema).pipe(
    Effect.orDie,
    Effect.map(
      (outputSchema) =>
        new McpSchema.Tool({
          ...tool,
          outputSchema: {
            ...outputSchema,
            properties: {
              guideVersion: {
                type: "string",
                description:
                  "The current version of noteit's guide. Topic changes says what each version changed.",
              },
              ...outputSchema.properties,
            },
            required: ["guideVersion", ...(outputSchema.required ?? [])],
          },
        }),
    ),
  );

export const GuideVersionedRegistry = Layer.effect(
  McpServer.McpServer,
  Effect.map(McpServer.McpServer, (registry) =>
    McpServer.McpServer.of({
      ...registry,
      addTool: Effect.fnUntraced(function* (registration) {
        const tool = yield* versionedTool(registration.tool);
        yield* registry.addTool({
          ...registration,
          tool,
          handle: (payload) =>
            registration
              .handle(payload)
              .pipe(
                Effect.map((result) =>
                  Predicate.isTagged(result, "InputRequired") ? result : versionedResult(result),
                ),
              ),
        });
      }),
    }),
  ),
);
