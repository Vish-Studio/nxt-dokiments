import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { trackEvent } from "@/lib/analytics/track";
import { apiFetch } from "@/lib/http/api-fetch";
import { queryKeys } from "@/lib/query/keys";
import { UnauthorizedError } from "@/lib/query/unauthorized-error";
import type { UserDocument } from "@/types/template";

const fetchDocuments = async (templateId?: string): Promise<UserDocument[]> => {
  const query = templateId
    ? `?templateId=${encodeURIComponent(templateId)}`
    : "";
  const response = await apiFetch(`/api/documents${query}`);

  if (response.status === 401) {
    throw new UnauthorizedError();
  }

  if (!response.ok) {
    throw new Error("Unable to load your documents.");
  }

  const data = (await response.json()) as { documents: UserDocument[] };
  return data.documents;
};

/** The signed-in user's documents, optionally filtered to those created from one template. */
export const useDocumentsQuery = (templateId?: string) =>
  useQuery({
    queryKey: queryKeys.documents.list(templateId),
    queryFn: () => fetchDocuments(templateId),
    // Changed only by this user's own mutations, which refresh the cache; skip focus refetches to save Firestore reads.
    refetchOnWindowFocus: false,
  });

const fetchDocument = async (documentId: string): Promise<UserDocument> => {
  const response = await apiFetch(`/api/documents/${documentId}`);

  if (!response.ok) {
    throw new Error("Unable to load this document.");
  }

  const data = (await response.json()) as { document: UserDocument };
  return data.document;
};

/** A single document by ID — used when a screen needs one document without the full list in memory. */
export const useDocumentQuery = (documentId: string | undefined) =>
  useQuery({
    queryKey: queryKeys.documents.detail(documentId ?? ""),
    queryFn: () => fetchDocument(documentId ?? ""),
    enabled: Boolean(documentId),
  });

/** Error shape returned by the documents API on a non-2xx response. */
type DocumentsApiError = { error: string };

export type CreateDocumentInput = {
  name: string;
  /** `false` hides the logo the document is created with. */
  showLogo?: boolean;
  templateId: string;
  values: Record<string, string>;
};

const postDocument = async (
  input: CreateDocumentInput,
): Promise<UserDocument> => {
  const response = await apiFetch("/api/documents", {
    body: JSON.stringify(input),
    headers: { "Content-Type": "application/json" },
    method: "POST",
  });

  const data = (await response.json()) as {
    document: UserDocument;
  } & Partial<DocumentsApiError>;

  if (!response.ok) {
    throw new Error(data.error ?? "Unable to create this document.");
  }

  return data.document;
};

/**
 * Creates a new document from a template.
 *
 * No optimistic insert here — unlike saving a template (a single click with an
 * obvious outcome), document creation goes through a multi-field editor and the
 * server assigns the ID/`templateSnapshot`, so there's nothing meaningful to show
 * ahead of the response. Invalidates the documents list on success so the new
 * document appears everywhere it's listed.
 */
export const useCreateDocumentMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: postDocument,
    onSuccess: (document, variables) => {
      void queryClient.invalidateQueries({
        queryKey: queryKeys.documents.all(),
      });
      trackEvent("document_created", {
        document_id: document.id,
        document_type: document.templateSnapshot?.documentType ?? "unknown",
        template_id: variables.templateId,
      });
    },
  });
};

export type DuplicateDocumentVariables = {
  /** ID of the saved document being duplicated. */
  documentId: string;
  /** Name of the copy, as edited in the draft. */
  name: string;
  /** Whether the copy draws its logo, as set in the draft. */
  showLogo?: boolean;
  /** Field values of the copy, as edited in the draft. */
  values: Record<string, string>;
};

const postDuplicateDocument = async ({
  documentId,
  name,
  showLogo,
  values,
}: DuplicateDocumentVariables): Promise<UserDocument> => {
  const response = await apiFetch(
    `/api/documents/${encodeURIComponent(documentId)}/duplicate`,
    {
      body: JSON.stringify({ name, showLogo, values }),
      headers: { "Content-Type": "application/json" },
      method: "POST",
    },
  );

  const data = (await response.json().catch(() => ({}))) as {
    document?: UserDocument;
  } & Partial<DocumentsApiError>;

  if (!response.ok || !data.document) {
    throw new Error(data.error ?? "Unable to duplicate this document.");
  }

  return data.document;
};

/**
 * Creates the copy of a document once the user confirms the duplicate draft.
 * The caller sends the source ID plus the edited `name` and `values`; the server
 * copies the saved snapshot itself. Resolves with the new document and
 * invalidates the documents cache so it is listed.
 */
export const useDuplicateDocumentMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: postDuplicateDocument,
    onSuccess: (document, variables) => {
      void queryClient.invalidateQueries({
        queryKey: queryKeys.documents.all(),
      });
      trackEvent("document_duplicated", {
        document_id: document.id,
        document_type: document.templateSnapshot?.documentType ?? "unknown",
        source_document_id: variables.documentId,
      });
    },
  });
};

export type UpdateDocumentInput = {
  name?: string;
  /** Shows or hides the document's frozen logo. */
  showLogo?: boolean;
  values?: Record<string, string>;
};

const patchDocument = async (
  documentId: string,
  patch: UpdateDocumentInput,
): Promise<UserDocument> => {
  const response = await apiFetch(`/api/documents/${documentId}`, {
    body: JSON.stringify(patch),
    headers: { "Content-Type": "application/json" },
    method: "PATCH",
  });

  const data = (await response.json()) as {
    document: UserDocument;
  } & Partial<DocumentsApiError>;

  if (!response.ok) {
    throw new Error(data.error ?? "Unable to save changes to this document.");
  }

  return data.document;
};

/**
 * Updates a document's `name`, `values` and/or `showLogo`.
 *
 * Optimistically applies the patch to both the detail cache and any matching
 * entry in the list cache, rolling back both on failure.
 */
export const useUpdateDocumentMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      documentId,
      patch,
    }: {
      documentId: string;
      patch: UpdateDocumentInput;
    }) => patchDocument(documentId, patch),
    onMutate: async ({ documentId, patch }) => {
      const detailKey = queryKeys.documents.detail(documentId);
      const previousDetail = queryClient.getQueryData<UserDocument>(detailKey);
      if (previousDetail) {
        queryClient.setQueryData<UserDocument>(detailKey, {
          ...previousDetail,
          ...patch,
        });
      }

      const previousLists = queryClient.getQueriesData<UserDocument[]>({
        queryKey: queryKeys.documents.all(),
      });
      previousLists.forEach(([key, documents]) => {
        if (!documents) return;
        queryClient.setQueryData<UserDocument[]>(
          key,
          documents.map((document) =>
            document.id === documentId ? { ...document, ...patch } : document,
          ),
        );
      });

      return { previousDetail, previousLists };
    },
    onError: (_error, { documentId }, context) => {
      if (context?.previousDetail) {
        queryClient.setQueryData(
          queryKeys.documents.detail(documentId),
          context.previousDetail,
        );
      }
      context?.previousLists.forEach(([key, documents]) => {
        queryClient.setQueryData(key, documents);
      });
    },
    onSettled: (_data, _error, { documentId }) => {
      void queryClient.invalidateQueries({
        queryKey: queryKeys.documents.all(),
      });
      void queryClient.invalidateQueries({
        queryKey: queryKeys.documents.detail(documentId),
      });
    },
    onSuccess: (_document, { documentId, patch }) => {
      trackEvent("document_updated", {
        document_id: documentId,
        name_changed: patch.name !== undefined,
        values_changed: patch.values !== undefined,
      });
    },
  });
};

const deleteDocumentRequest = async (documentId: string): Promise<void> => {
  const response = await apiFetch(`/api/documents/${documentId}`, {
    method: "DELETE",
  });

  if (!response.ok) {
    throw new Error("Unable to delete this document.");
  }
};

/**
 * Deletes a document.
 *
 * Optimistically removes it from every matching list cache entry, rolling back on failure.
 */
export const useDeleteDocumentMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (documentId: string) => deleteDocumentRequest(documentId),
    onMutate: async (documentId) => {
      const previousLists = queryClient.getQueriesData<UserDocument[]>({
        queryKey: queryKeys.documents.all(),
      });
      const deletedDocument = previousLists
        .flatMap(([, documents]) => documents ?? [])
        .find((document) => document.id === documentId);

      previousLists.forEach(([key, documents]) => {
        if (!documents) return;
        queryClient.setQueryData<UserDocument[]>(
          key,
          documents.filter((document) => document.id !== documentId),
        );
      });

      return { deletedDocument, previousLists };
    },
    onError: (_error, _documentId, context) => {
      context?.previousLists.forEach(([key, documents]) => {
        queryClient.setQueryData(key, documents);
      });
    },
    onSettled: () => {
      void queryClient.invalidateQueries({
        queryKey: queryKeys.documents.all(),
      });
    },
    onSuccess: (_data, documentId, context) => {
      trackEvent("document_deleted", {
        document_id: documentId,
        template_id: context?.deletedDocument?.templateId ?? "",
      });
    },
  });
};
