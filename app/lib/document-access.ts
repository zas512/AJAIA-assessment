export type ShareRole = "viewer" | "editor";
export type DocumentRole = "owner" | ShareRole;

export type Collaborator = { _id: string; name: string; role: ShareRole };

export const roleLabels = {
  owner: "Owner",
  viewer: "Can view",
  editor: "Can edit",
} as const;

export function isShareRole(value: unknown): value is ShareRole {
  return value === "viewer" || value === "editor";
}
