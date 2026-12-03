"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useProfile, useUpdateProfile } from "@scholau/api/react";
import { getBrowserSupabase } from "@/lib/supabase/browser";
import { usernameSchema } from "@scholau/core";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { ProfilePhotoEditor } from "./profile-photo-editor";

/** Offered once per account, after the notification prompt has finished. */
export function AvatarWelcome({ owner, ready }: { owner: string; ready: boolean }) {
  const queryClient = useQueryClient();
  const profile = useProfile();
  const update = useUpdateProfile();
  const [username, setUsername] = useState("");
  const [nameError, setNameError] = useState("");
  const [editing, setEditing] = useState(false);
  const status = useQuery({
    queryKey: ["scholau", "avatar-setup", owner],
    enabled: ready && profile.data?.id === owner,
    queryFn: async () => {
      const result = await getBrowserSupabase().rpc("get_avatar_setup_v1");
      if (result.error) throw result.error;
      return result.data as { completed: boolean };
    },
    retry: 1,
    staleTime: Infinity,
  });
  const complete = useMutation({
    mutationFn: async () => {
      const parsed = usernameSchema.safeParse(username);
      if (!parsed.success) {
        setNameError("Use 3–24 letters, numbers or underscores.");
        throw new Error("INVALID_USERNAME");
      }
      setNameError("");
      const client = getBrowserSupabase();
      const available = await client.rpc("is_username_available_v1", { p_username: parsed.data });
      if (available.error) throw available.error;
      if (!available.data && parsed.data !== profile.data?.username) {
        setNameError("That username is taken. Choose another.");
        throw new Error("USERNAME_TAKEN");
      }
      try {
        await update.mutateAsync({ username: parsed.data });
      } catch (error) {
        setNameError("Could not save this username. Try another.");
        throw error;
      }

      const result = await getBrowserSupabase().rpc("complete_avatar_setup_v1");
      if (result.error) throw result.error;
    },
    onSuccess: () => { status.refetch(); void queryClient.invalidateQueries({ queryKey: ["scholau", "product-tour", owner] }); },
  });
  const open = ready && profile.data?.id === owner && status.data?.completed === false && !complete.isSuccess;
  function finish() { if (!editing && !complete.isPending) complete.mutate(); }

  return <Dialog open={open} onOpenChange={next => { if (!next) finish(); }}>
    <DialogContent hideClose className="avatar-welcome-dialog" onInteractOutside={event => event.preventDefault()} onEscapeKeyDown={event => event.preventDefault()}>
      <div className="avatar-welcome-heading">
        <DialogTitle>Your profile</DialogTitle>
        <DialogDescription>Choose a username and profile picture.</DialogDescription>
      </div>
      <Field id="welcome-username" label="Username" error={nameError || undefined}>
        <Input value={username} disabled={complete.isPending} autoComplete="username" autoCapitalize="none" spellCheck={false} maxLength={24} placeholder="Choose your username" onChange={event => { setUsername(event.target.value); setNameError(""); }} />
      </Field>
      {profile.data ? <ProfilePhotoEditor profile={profile.data} onboarding onInteractionChange={setEditing} /> : null}
      <div className="avatar-welcome-footer">
        {complete.isError ? <p role="alert">Couldn’t continue. Please try again.</p> : null}
        <Button className="w-full" disabled={editing || username.trim().length < 3} loading={complete.isPending} onClick={finish}>Continue</Button>
      </div>
    </DialogContent>
  </Dialog>;
}
