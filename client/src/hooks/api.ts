// React Query hooks for every API endpoint. Components never call axios
// directly: they use these, so caching and refreshing stay consistent.
import { keepPreviousData, useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { api, UserError } from '@/lib/api';
import { COVER_LETTER_MAX_BYTES, COVER_LETTER_TYPES } from '@/lib/constants';
import { todayISO } from '@/lib/format';
import type {
  CompanyDetail,
  CoverLetterUploadResult,
  CompanyInput,
  CompanyListItem,
  Company,
  Contact,
  ContactInput,
  ContactListItem,
  DashboardData,
  Interview,
  InterviewInput,
  Job,
  JobDetail,
  JobInput,
  JobListItem,
  JobListParams,
  JobStats,
  Note,
  Paginated,
  SearchResults,
  User,
} from '@/lib/types';

export const ME_KEY = ['me'] as const;

/** After any write, refetch everything except the session and server features. Cheap at this app's size, and never stale. */
const refreshData = (qc: QueryClient) =>
  qc.invalidateQueries({ predicate: (q) => q.queryKey[0] !== 'me' && q.queryKey[0] !== 'features' });

/** Drops empty values so they don't reach the query string. */
const clean = <T extends object>(params: T) =>
  Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')) as Partial<T>;

// ---------------- auth ----------------

export function useMe() {
  return useQuery({
    queryKey: ME_KEY,
    queryFn: async () => {
      try {
        const { data } = await api.get<{ user: User }>('/auth/me');
        return data.user;
      } catch (err) {
        if ((err as { response?: { status?: number } }).response?.status === 401) return null;
        throw err;
      }
    },
    staleTime: 5 * 60_000,
    retry: false,
  });
}

export function useLogin() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: { email: string; password: string }) =>
      (await api.post<{ user: User }>('/auth/login', body)).data.user,
    onSuccess: (user) => {
      qc.removeQueries({ predicate: (q) => q.queryKey[0] !== 'me' });
      qc.setQueryData(ME_KEY, user);
    },
  });
}

export function useRegister() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: { name: string; email: string; password: string }) =>
      (await api.post<{ user: User }>('/auth/register', body)).data.user,
    onSuccess: (user) => {
      qc.removeQueries({ predicate: (q) => q.queryKey[0] !== 'me' });
      qc.setQueryData(ME_KEY, user);
    },
  });
}

export function useLogout() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      await api.post('/auth/logout');
    },
    onSettled: () => {
      qc.clear();
      qc.setQueryData(ME_KEY, null);
    },
  });
}

export const useForgotPassword = () =>
  useMutation({
    mutationFn: async (body: { email: string }) =>
      (await api.post<{ message: string }>('/auth/forgot-password', body)).data,
  });

export const useResetPassword = () =>
  useMutation({
    mutationFn: async (body: { token: string; password: string }) =>
      (await api.post<{ message: string }>('/auth/reset-password', body)).data,
  });

// ---------------- dashboard & stats ----------------

export const useDashboard = () =>
  useQuery({
    queryKey: ['dashboard', todayISO()],
    queryFn: async () => (await api.get<DashboardData>('/dashboard', { params: { date: todayISO() } })).data,
  });

export const useJobStats = () =>
  useQuery({
    queryKey: ['jobStats', todayISO()],
    queryFn: async () => (await api.get<JobStats>('/jobs/stats', { params: { date: todayISO() } })).data,
  });

// ---------------- jobs ----------------

export const useJobs = (params: JobListParams, options: { enabled?: boolean } = {}) =>
  useQuery({
    queryKey: ['jobs', clean(params)],
    queryFn: async () => (await api.get<Paginated<JobListItem>>('/jobs', { params: clean(params) })).data,
    placeholderData: keepPreviousData,
    ...options,
  });

export const useJob = (id: string | undefined) =>
  useQuery({
    queryKey: ['job', id],
    queryFn: async () => (await api.get<{ job: JobDetail }>(`/jobs/${id}`)).data.job,
    enabled: !!id,
  });

export function useCreateJob() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: JobInput) => (await api.post<{ job: Job }>('/jobs', body)).data.job,
    onSuccess: () => refreshData(qc),
  });
}

export function useUpdateJob() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...body }: JobInput & { id: string }) =>
      (await api.patch<{ job: Job }>(`/jobs/${id}`, body)).data.job,
    onSuccess: () => refreshData(qc),
  });
}

export function useDeleteJob() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/jobs/${id}`);
    },
    onSuccess: (_d, id) => {
      qc.removeQueries({ queryKey: ['job', id] });
      return refreshData(qc);
    },
  });
}

// ---------------- notes ----------------

export function useCreateNote() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ jobId, note }: { jobId: string; note: string }) =>
      (await api.post<{ note: Note }>(`/jobs/${jobId}/notes`, { note })).data.note,
    onSuccess: () => refreshData(qc),
  });
}

export function useUpdateNote() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, note }: { id: string; note: string }) =>
      (await api.patch<{ note: Note }>(`/notes/${id}`, { note })).data.note,
    onSuccess: () => refreshData(qc),
  });
}

export function useDeleteNote() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/notes/${id}`);
    },
    onSuccess: () => refreshData(qc),
  });
}

// ---------------- interviews ----------------

export function useSaveInterview() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, jobId, ...body }: InterviewInput & { id?: string; jobId: string }) =>
      id
        ? (await api.patch<{ interview: Interview }>(`/interviews/${id}`, body)).data.interview
        : (await api.post<{ interview: Interview }>(`/jobs/${jobId}/interviews`, body)).data.interview,
    onSuccess: () => refreshData(qc),
  });
}

export function useDeleteInterview() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/interviews/${id}`);
    },
    onSuccess: () => refreshData(qc),
  });
}

// ---------------- companies ----------------

export const useCompanies = (search?: string) =>
  useQuery({
    queryKey: ['companies', search ?? ''],
    queryFn: async () =>
      (await api.get<{ data: CompanyListItem[] }>('/companies', { params: clean({ search }) })).data.data,
    placeholderData: keepPreviousData,
  });

export const useCompany = (id: string | undefined | null) =>
  useQuery({
    queryKey: ['company', id],
    queryFn: async () => (await api.get<{ company: CompanyDetail }>(`/companies/${id}`)).data.company,
    enabled: !!id,
  });

export function useSaveCompany() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...body }: CompanyInput & { id?: string }) =>
      id
        ? (await api.patch<{ company: Company }>(`/companies/${id}`, body)).data.company
        : (await api.post<{ company: Company }>('/companies', body)).data.company,
    onSuccess: () => refreshData(qc),
  });
}

// ---------------- contacts ----------------

export const useContacts = (params: { company_id?: string; job_id?: string; search?: string } = {}) =>
  useQuery({
    queryKey: ['contacts', clean(params)],
    queryFn: async () =>
      (await api.get<{ data: ContactListItem[] }>('/contacts', { params: clean(params) })).data.data,
    placeholderData: keepPreviousData,
  });

export function useSaveContact() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...body }: ContactInput & { id?: string }) =>
      id
        ? (await api.patch<{ contact: Contact }>(`/contacts/${id}`, body)).data.contact
        : (await api.post<{ contact: Contact }>('/contacts', body)).data.contact,
    onSuccess: () => refreshData(qc),
  });
}

export function useDeleteContact() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/contacts/${id}`);
    },
    onSuccess: () => refreshData(qc),
  });
}

// ---------------- search ----------------

export const useSearch = (q: string) =>
  useQuery({
    queryKey: ['search', q],
    queryFn: async () => (await api.get<SearchResults>('/search', { params: { q } })).data,
    enabled: q.trim().length > 0,
    placeholderData: keepPreviousData,
    staleTime: 30_000,
  });

// ---------------- server features ----------------

/** What this deployment has set up (e.g. file storage for cover letter uploads). */
export function useFeatures() {
  return useQuery({
    queryKey: ['features'],
    queryFn: async () =>
      (await api.get<{ features: { cover_letter_files: boolean } }>('/health')).data.features,
    staleTime: Infinity,
    retry: false,
  });
}

// ---------------- cover letter files ----------------

/** Same-origin link that checks ownership, then redirects to a short-lived private download. */
export const coverLetterFileUrl = (jobId: string) => `${api.defaults.baseURL}/jobs/${jobId}/cover-letter/file`;

/** Returns an error message, or null when the file can be uploaded. */
export function checkCoverLetterFile(file: File): string | null {
  const name = file.name.toLowerCase();
  const typeOk = Object.entries(COVER_LETTER_TYPES).some(([type, ext]) => file.type === type || name.endsWith(ext));
  if (!typeOk) return 'Choose a PDF or DOCX file.';
  if (file.size > COVER_LETTER_MAX_BYTES) return 'That file is over 7 MB. Try a smaller export.';
  if (file.size === 0) return 'That file is empty.';
  return null;
}

/** PUTs a file to a presigned URL, reporting progress (fetch can't report upload progress). */
function putWithProgress(url: string, file: File, headers: Record<string, string>, onProgress?: (percent: number) => void) {
  return new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', url);
    for (const [k, v] of Object.entries(headers)) xhr.setRequestHeader(k, v);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress?.((e.loaded / e.total) * 100);
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error(String(xhr.status))));
    xhr.onerror = () => reject(new Error('network'));
    xhr.send(file);
  });
}

/**
 * Uploads straight from the browser to private Neon Object Storage (the API
 * never receives the file), then tells the API to attach it to the job.
 */
export function useUploadCoverLetter() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ jobId, file, onProgress }: { jobId: string; file: File; onProgress?: (percent: number) => void }) => {
      const problem = checkCoverLetterFile(file);
      if (problem) throw new UserError(problem);

      // Some phones report DOCX with an empty or generic type: go by the extension.
      const ext = file.name.toLowerCase().endsWith('.docx') ? '.docx' : '.pdf';
      const contentType = Object.entries(COVER_LETTER_TYPES).find(([, e]) => e === ext)![0];

      // 1. A 10-minute upload link for this job, signed for exactly this type and size.
      const { data } = await api.post<{ upload_url: string; pathname: string; headers: Record<string, string> }>(
        `/jobs/${jobId}/cover-letter/upload`,
        { file_name: file.name, content_type: contentType, size: file.size },
      );
      // 2. Browser → storage.
      await putWithProgress(data.upload_url, file, data.headers, onProgress).catch(() => {
        throw new UserError('The upload didn’t finish. Check your connection and try again.');
      });
      // 3. Attach it to the job. The API checks the stored file's size and type, reads its
      //    text, and fills the job's letter text with it when that text is empty.
      return (await api.put<CoverLetterUploadResult>(`/jobs/${jobId}/cover-letter/file`, { pathname: data.pathname, file_name: file.name }))
        .data;
    },
    onSuccess: () => refreshData(qc),
  });
}

export function useRemoveCoverLetterFile() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (jobId: string) => {
      await api.delete(`/jobs/${jobId}/cover-letter/file`);
    },
    onSuccess: () => refreshData(qc),
  });
}
