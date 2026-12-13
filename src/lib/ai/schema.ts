import { z } from "zod";
import {
  AnalysisOutputSchema,
  type AnalysisOutput,
} from "@/lib/validation/schemas";

export { AnalysisOutputSchema, type AnalysisOutput };

export function getAnalysisResponseJsonSchema(): Record<string, unknown> {
  const jsonSchema = z.toJSONSchema(AnalysisOutputSchema) as Record<
    string,
    unknown
  >;
  delete jsonSchema.$schema;
  return jsonSchema;
}
