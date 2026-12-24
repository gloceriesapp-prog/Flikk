import { useAuthStore } from '../../store/useAuthStore';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert } from 'react-native';
import { ApiError, apiRequest } from '../../api/client';

export interface Profile {
  phone: string;
  name: string | null;
  email?: string | null;
  birthday?: string | null;
  gender?: string | null;
  isApproved: boolean;
  hasStore: boolean;
}

export interface ProfilePatch {
  name?: string;
  email?: string | null;
  birthday?: string | null;
  gender?: string | null;
}

interface ApiMe {
  phone: string;
  name: string | null;
  email?: string | null;
  birthday?: string | null;
  gender?: string | null;
  is_approved: boolean;
  has_store: boolean;
}

export function useProfile() {
  const customerId = useAuthStore((state) => state.customerId);
  return useQuery({
    queryKey: ['profile', 'me', customerId],
    queryFn: async () => {
      const data = await apiRequest<ApiMe>('/auth/me');
      const profile: Profile = {
        phone: data.phone,
        name: data.name,
        email: data.email ?? null,
        birthday: data.birthday ?? null,
        gender: data.gender ?? null,
        isApproved: data.is_approved,
        hasStore: data.has_store,
      };
      return profile;
    },
  });
}

// Saves AccountDetailsCard profile edits via PATCH /auth/me.
// Phone is never sent: it is the verified OTP identity, not editable.
export function useUpdateProfileField() {
  const customerId = useAuthStore((state) => state.customerId);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (patch: ProfilePatch) =>
      apiRequest<Partial<ApiMe>>('/auth/me', { method: 'PATCH', body: patch }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['profile', 'me', customerId] }),
    onError: (err) => {
      // Allow AccountDetailsCard to fall back gracefully when an older server
      // hasn't applied the new profile columns migration yet.
      if (err instanceof ApiError && (err.code === 'PROFILE_SCHEMA_PENDING' || err.code === 'INVALID_PROFILE_FIELDS')) {
        return;
      }
      Alert.alert(
        'Could not save your profile',
        err instanceof ApiError ? err.message : 'Please check your connection and try again.',
      );
      void queryClient.invalidateQueries({ queryKey: ['profile', 'me', customerId] });
    },
  });
}
