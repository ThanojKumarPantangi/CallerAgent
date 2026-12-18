import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Loader2, Plus, Trash2, X } from "lucide-react";
import api from "@/lib/api";
import { Card, CardHeader, CardContent } from "@/components/ui/card";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { formatPhone, formatDate } from "@/lib/utils";

const COUNTRY_CODES = [
  { code: "+91", label: "IN (+91)" },
  { code: "+1", label: "US/CA (+1)" },
  { code: "+44", label: "UK (+44)" },
  { code: "+971", label: "UAE (+971)" },
  { code: "+65", label: "SG (+65)" },
  { code: "+61", label: "AU (+61)" },
  { code: "+49", label: "DE (+49)" },
  { code: "+81", label: "JP (+81)" },
];

const typeVariant = {
  vip: "success",
  blocklist: "danger",
  known: "info",
};

const selectClass =
  "block w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 transition-colors focus:border-teal-500 focus:outline-none focus:ring-1 focus:ring-teal-500 dark:border-white/[0.1] dark:bg-[#181B24] dark:text-[#F4F5F7]";

export default function ContactsPage() {
  const queryClient = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [form, setForm] = useState({
    countryCode: "+91",
    phoneNumber: "",
    name: "",
    type: "known",
    notes: "",
  });

  const { data: contacts, isLoading } = useQuery({
    queryKey: ["contacts"],
    queryFn: async () => {
      const res = await api.get("/contacts");
      return res.data.contacts;
    },
  });

  const addContact = useMutation({
    mutationFn: (data) => {
      const cleaned = data.phoneNumber.replace(/[\s\-()]/g, "");
      const fullPhone = cleaned.startsWith("+")
        ? cleaned
        : `${data.countryCode}${cleaned.replace(/^0+/, "")}`;
      return api.post("/contacts", {
        phoneNumber: fullPhone,
        name: data.name,
        type: data.type,
        notes: data.notes,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["contacts"] });
      setShowForm(false);
      setForm({ countryCode: "+91", phoneNumber: "", name: "", type: "known", notes: "" });
    },
  });

  const deleteContact = useMutation({
    mutationFn: (phoneNumber) => api.delete(`/contacts/${encodeURIComponent(phoneNumber)}`),
    onSuccess: () => {
      setDeleteTarget(null);
      queryClient.invalidateQueries({ queryKey: ["contacts"] });
    },
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-[#F4F5F7]">
            Contacts
          </h1>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            Manage VIP, known, and blocklisted callers
          </p>
        </div>
        <Button variant={showForm ? "secondary" : "primary"} onClick={() => setShowForm(!showForm)}>
          {showForm ? (
            <>
              <X className="mr-2 h-4 w-4" />
              Cancel
            </>
          ) : (
            <>
              <Plus className="mr-2 h-4 w-4" />
              Add contact
            </>
          )}
        </Button>
      </div>

      {showForm && (
        <Card>
          <CardHeader>
            <h3 className="text-base font-semibold text-zinc-900 dark:text-[#F4F5F7]">
              New contact
            </h3>
          </CardHeader>
          <CardContent>
            <form
              className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-6 items-end"
              onSubmit={(e) => {
                e.preventDefault();
                addContact.mutate(form);
              }}
            >
              <div className="space-y-1.5 sm:col-span-2 lg:col-span-2">
                <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300">
                  Phone number
                </label>
                <div className="flex items-center gap-2">
                  <select
                    aria-label="Country Code"
                    className="w-28 shrink-0 rounded-lg border border-zinc-200 bg-white px-2.5 py-2 text-sm text-zinc-900 transition-colors focus:border-teal-500 focus:outline-none focus:ring-1 focus:ring-teal-500 dark:border-white/[0.1] dark:bg-[#181B24] dark:text-[#F4F5F7]"
                    value={form.countryCode}
                    onChange={(e) => setForm({ ...form, countryCode: e.target.value })}
                  >
                    {COUNTRY_CODES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                  <input
                    type="tel"
                    placeholder="9876543210"
                    className="min-w-0 flex-1 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 transition-colors focus:border-teal-500 focus:outline-none focus:ring-1 focus:ring-teal-500 placeholder:text-zinc-400 dark:border-white/[0.1] dark:bg-[#181B24] dark:text-[#F4F5F7] dark:placeholder:text-zinc-500"
                    value={form.phoneNumber}
                    onChange={(e) => setForm({ ...form, phoneNumber: e.target.value })}
                    required
                  />
                </div>
              </div>
              <Input
                label="Name"
                placeholder="Mom"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                required
              />
              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300">
                  Type
                </label>
                <select
                  className={selectClass}
                  value={form.type}
                  onChange={(e) => setForm({ ...form, type: e.target.value })}
                >
                  <option value="vip">VIP</option>
                  <option value="known">Known</option>
                  <option value="blocklist">Blocklist</option>
                </select>
              </div>
              <Input
                label="Notes"
                placeholder="Family / Delivery"
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
              />
              <div className="flex items-end">
                <Button type="submit" className="w-full" disabled={addContact.isPending}>
                  {addContact.isPending ? "Saving..." : "Save contact"}
                </Button>
              </div>
            </form>
            {addContact.isError && (
              <p className="mt-3 text-xs text-rose-600 dark:text-rose-400">
                Failed to save contact. Enter a valid phone number (digits only, without spaces).
              </p>
            )}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="flex items-center justify-center py-16">
              <div className="h-6 w-6 animate-spin rounded-full border-2 border-teal-500 border-t-transparent" />
            </div>
          ) : !contacts || contacts.length === 0 ? (
            <div className="py-12 px-4 text-center text-sm text-zinc-500 dark:text-zinc-400">
              No contacts added yet. Click &ldquo;Add contact&rdquo; to mark VIPs or block repeat
              callers.
            </div>
          ) : (
            <>
              {/* Mobile Card List (< md) */}
              <div className="divide-y divide-zinc-200 dark:divide-white/[0.06] md:hidden">
                {contacts.map((contact) => (
                  <div key={contact._id} className="p-4 flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-zinc-900 dark:text-[#F4F5F7]">
                          {contact.name}
                        </span>
                        <Badge variant={typeVariant[contact.type]}>{contact.type}</Badge>
                      </div>
                      <p className="font-mono text-xs text-zinc-600 dark:text-zinc-300">
                        {formatPhone(contact.phoneNumber)}
                      </p>
                      {contact.notes && (
                        <p className="text-xs text-zinc-500 dark:text-zinc-400">{contact.notes}</p>
                      )}
                      <p className="text-[11px] text-zinc-400 dark:text-zinc-500">
                        Added {formatDate(contact.createdAt)}
                      </p>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={
                        deleteContact.isPending &&
                        deleteTarget?.phoneNumber === contact.phoneNumber
                      }
                      onClick={() => setDeleteTarget(contact)}
                      title="Delete contact"
                      aria-label={`Delete ${contact.name}`}
                    >
                      {deleteContact.isPending &&
                      deleteTarget?.phoneNumber === contact.phoneNumber ? (
                        <Loader2 className="h-4 w-4 animate-spin text-rose-500" />
                      ) : (
                        <Trash2 className="h-4 w-4 text-rose-500" />
                      )}
                    </Button>
                  </div>
                ))}
              </div>

              {/* Desktop Table (md+) */}
              <div className="hidden md:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead>Phone</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Notes</TableHead>
                      <TableHead>Added</TableHead>
                      <TableHead className="w-16 text-right"></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {contacts.map((contact) => (
                      <TableRow key={contact._id}>
                        <TableCell className="font-medium">{contact.name}</TableCell>
                        <TableCell className="font-mono text-xs">
                          {formatPhone(contact.phoneNumber)}
                        </TableCell>
                        <TableCell>
                          <Badge variant={typeVariant[contact.type]}>{contact.type}</Badge>
                        </TableCell>
                        <TableCell className="text-zinc-500 dark:text-zinc-400">
                          {contact.notes || "--"}
                        </TableCell>
                        <TableCell className="text-xs text-zinc-500 dark:text-zinc-400">
                          {formatDate(contact.createdAt)}
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            variant="ghost"
                            size="sm"
                            disabled={
                              deleteContact.isPending &&
                              deleteTarget?.phoneNumber === contact.phoneNumber
                            }
                            onClick={() => setDeleteTarget(contact)}
                            title="Delete contact"
                            aria-label={`Delete ${contact.name}`}
                          >
                            {deleteContact.isPending &&
                            deleteTarget?.phoneNumber === contact.phoneNumber ? (
                              <Loader2 className="h-4 w-4 animate-spin text-rose-500" />
                            ) : (
                              <Trash2 className="h-4 w-4 text-rose-500" />
                            )}
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete contact?"
        description={
          deleteTarget
            ? `Remove ${deleteTarget.name} (${formatPhone(deleteTarget.phoneNumber)}) from your contacts? Future calls from this number will be treated as unknown callers.`
            : ""
        }
        confirmLabel="Delete contact"
        loadingLabel="Deleting..."
        isLoading={deleteContact.isPending}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) deleteContact.mutate(deleteTarget.phoneNumber);
        }}
      />
    </div>
  );
}
