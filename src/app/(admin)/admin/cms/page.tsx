"use client";

import { useCallback, useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { FormField } from '@/components/ui/form-field';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useToast } from '@/components/ui/use-toast';

interface CmsPayload {
  siteContent: { id: string; key: string; title: string | null; content: { text?: string }; isActive: boolean }[];
  heroSlides: { id: string; imageUrl: string; headline: string | null; subHeadline: string | null; ctaText: string | null; ctaLink: string | null; sortOrder: number; isActive: boolean }[];
  workCategories: { id: string; name: string; slug: string; sortOrder: number; isActive: boolean }[];
  workItems: { id: string; title: string; description: string; categoryId: string; category: { name: string }; isFeatured: boolean; isActive: boolean }[];
  teamMembers: { id: string; name: string; role: string; bio: string | null; imageUrl: string | null; isActive: boolean }[];
  coreValues: { id: string; title: string; description: string; iconName: string | null; isActive: boolean }[];
  seoSettings: { id: string; pagePath: string; metaTitle: string | null; metaDescription: string | null }[];
}

const SITE_CONTENT_KEYS = [
  { key: 'mission', label: 'Our Mission' },
  { key: 'vision', label: 'Our Vision' },
  { key: 'about_history', label: 'Our History' },
  { key: 'donate_intro', label: 'Donate Intro' },
  { key: 'footer', label: 'Footer Summary' },
];

export default function AdminCmsPage() {
  const { toast } = useToast();
  const [tab, setTab] = useState<'content' | 'hero' | 'values' | 'team' | 'work' | 'seo'>('content');
  const [cms, setCms] = useState<CmsPayload | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  const [contentForm, setContentForm] = useState({ key: 'mission', title: '', text: '' });
  const [heroForm, setHeroForm] = useState({ imageUrl: '', headline: '', subHeadline: '', ctaText: '', ctaLink: '/donate', sortOrder: '0' });
  const [valueForm, setValueForm] = useState({ title: '', description: '', iconName: '', sortOrder: '0' });
  const [teamForm, setTeamForm] = useState({ name: '', role: '', bio: '', imageUrl: '', sortOrder: '0' });
  const [categoryName, setCategoryName] = useState('');
  const [workForm, setWorkForm] = useState({ categoryId: '', title: '', description: '', imageUrl: '' });
  const [seoForm, setSeoForm] = useState({ pagePath: '/', metaTitle: '', metaDescription: '' });

  const loadCms = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/cms');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load CMS');
      setCms(data);
      if (data.workCategories?.length > 0) {
        setWorkForm((prev) => ({ ...prev, categoryId: prev.categoryId || data.workCategories[0].id }));
      }
    } catch (error) {
      toast({
        title: 'Error',
        description: error instanceof Error ? error.message : 'Failed to load CMS',
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadCms();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadCms]);

  const uploadCmsImage = async (file: File): Promise<string> => {
    const fd = new FormData();
    fd.append('file', file);
    fd.append('type', 'cms');
    const res = await fetch('/api/uploads/admin', { method: 'POST', body: fd });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Image upload failed');
    return data.url as string;
  };

  const saveEntity = async (entity: string, data: Record<string, unknown>, onDone?: () => void) => {
    setIsSaving(true);
    try {
      const res = await fetch('/api/admin/cms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ entity, data }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to save');
      toast({ title: 'Saved', description: `${entity} saved.` });
      onDone?.();
      void loadCms();
    } catch (error) {
      toast({
        title: 'Error',
        description: error instanceof Error ? error.message : 'Failed to save',
        variant: 'destructive',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const toggleActive = async (entity: string, id: string, isActive: boolean) => {
    try {
      const res = await fetch('/api/admin/cms', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ entity, id, isActive }),
      });
      if (!res.ok) throw new Error('Failed to update');
      void loadCms();
    } catch (error) {
      toast({
        title: 'Error',
        description: error instanceof Error ? error.message : 'Failed to update',
        variant: 'destructive',
      });
    }
  };

  const deleteEntity = async (entity: string, id: string) => {
    if (!confirm('Delete this item?')) return;
    try {
      const res = await fetch(`/api/admin/cms?entity=${entity}&id=${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Failed to delete');
      void loadCms();
    } catch (error) {
      toast({
        title: 'Error',
        description: error instanceof Error ? error.message : 'Failed to delete',
        variant: 'destructive',
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">Content Management</h1>
          <p className="text-sm text-slate-500 mt-1">Manage public website sections, hero slides, projects, team, and SEO.</p>
        </div>
        <div className="inline-flex flex-wrap gap-1 rounded-xl border border-slate-200 bg-white p-1 shadow-2xs">
          {(['content', 'hero', 'values', 'team', 'work', 'seo'] as const).map((t) => (
            <Button key={t} size="sm" variant={tab === t ? 'default' : 'ghost'} onClick={() => setTab(t)}>
              {t.toUpperCase()}
            </Button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <p className="text-center text-muted-foreground py-12">Loading CMS...</p>
      ) : (
        <>
          {tab === 'content' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card>
                <CardHeader>
                  <CardTitle>Update Site Section</CardTitle>
                </CardHeader>
                <CardContent>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void saveEntity('SiteContent', {
                        key: contentForm.key,
                        title: contentForm.title,
                        content: { text: contentForm.text },
                        isActive: true,
                      });
                    }}
                    className="space-y-4"
                  >
                    <FormField label="Section Key">
                      <Select
                        value={contentForm.key}
                        onValueChange={(v) => {
                          const existing = cms?.siteContent.find((c) => c.key === v);
                          setContentForm({
                            key: v,
                            title: existing?.title || '',
                            text: existing?.content?.text || '',
                          });
                        }}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {SITE_CONTENT_KEYS.map((k) => (
                            <SelectItem key={k.key} value={k.key}>
                              {k.label} ({k.key})
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </FormField>
                    <FormField label="Heading / Title">
                      <Input
                        value={contentForm.title}
                        onChange={(e) => setContentForm({ ...contentForm, title: e.target.value })}
                      />
                    </FormField>
                    <FormField label="Body Text" required>
                      <Textarea
                        rows={5}
                        required
                        value={contentForm.text}
                        onChange={(e) => setContentForm({ ...contentForm, text: e.target.value })}
                      />
                    </FormField>
                    <Button type="submit" disabled={isSaving}>
                      {isSaving ? 'Saving...' : 'Save Section'}
                    </Button>
                  </form>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Configured Sections</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {(cms?.siteContent ?? []).length === 0 ? (
                    <p className="text-sm text-muted-foreground">No custom sections yet (using defaults).</p>
                  ) : (
                    cms?.siteContent.map((item) => (
                      <div key={item.id} className="border rounded p-3 space-y-1">
                        <p className="font-mono text-xs text-muted-foreground">{item.key}</p>
                        <p className="font-medium">{item.title || item.key}</p>
                        <p className="text-sm text-muted-foreground">{item.content?.text || ''}</p>
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>
            </div>
          )}

          {tab === 'hero' && (
            <div className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle>Add Hero Slide</CardTitle>
                </CardHeader>
                <CardContent>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void saveEntity('HeroSlide', { ...heroForm, sortOrder: Number(heroForm.sortOrder) }, () =>
                        setHeroForm({ imageUrl: '', headline: '', subHeadline: '', ctaText: '', ctaLink: '/donate', sortOrder: '0' })
                      );
                    }}
                    className="grid grid-cols-1 md:grid-cols-2 gap-4"
                  >
                    <FormField label="Image URL (or upload)" required>
                      <Input
                        required
                        value={heroForm.imageUrl}
                        onChange={(e) => setHeroForm({ ...heroForm, imageUrl: e.target.value })}
                        placeholder="https://..."
                      />
                      <Input
                        type="file"
                        accept="image/*"
                        className="mt-2"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          try {
                            const url = await uploadCmsImage(file);
                            setHeroForm((p) => ({ ...p, imageUrl: url }));
                            toast({ title: 'Uploaded', description: 'Hero image uploaded.' });
                          } catch (err) {
                            toast({ title: 'Error', description: err instanceof Error ? err.message : 'Upload failed', variant: 'destructive' });
                          }
                        }}
                      />
                    </FormField>
                    <FormField label="Headline">
                      <Input
                        value={heroForm.headline}
                        onChange={(e) => setHeroForm({ ...heroForm, headline: e.target.value })}
                      />
                    </FormField>
                    <FormField label="Sub-headline">
                      <Input
                        value={heroForm.subHeadline}
                        onChange={(e) => setHeroForm({ ...heroForm, subHeadline: e.target.value })}
                      />
                    </FormField>
                    <div className="grid grid-cols-2 gap-3">
                      <FormField label="CTA Text">
                        <Input
                          value={heroForm.ctaText}
                          onChange={(e) => setHeroForm({ ...heroForm, ctaText: e.target.value })}
                        />
                      </FormField>
                      <FormField label="CTA Link">
                        <Input
                          value={heroForm.ctaLink}
                          onChange={(e) => setHeroForm({ ...heroForm, ctaLink: e.target.value })}
                        />
                      </FormField>
                    </div>
                    <div className="md:col-span-2">
                      <Button type="submit" disabled={isSaving}>
                        Add Slide
                      </Button>
                    </div>
                  </form>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Hero Slides ({cms?.heroSlides.length ?? 0})</CardTitle>
                </CardHeader>
                <CardContent>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Headline</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {(cms?.heroSlides ?? []).map((s) => (
                        <TableRow key={s.id}>
                          <TableCell>{s.headline || s.imageUrl}</TableCell>
                          <TableCell>{s.isActive ? 'Published' : 'Hidden'}</TableCell>
                          <TableCell className="flex gap-2">
                            <Button size="sm" variant="outline" onClick={() => toggleActive('HeroSlide', s.id, !s.isActive)}>
                              {s.isActive ? 'Unpublish' : 'Publish'}
                            </Button>
                            <Button size="sm" variant="destructive" onClick={() => deleteEntity('HeroSlide', s.id)}>
                              Delete
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            </div>
          )}

          {tab === 'values' && (
            <div className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle>Add Core Value</CardTitle>
                </CardHeader>
                <CardContent>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void saveEntity('CoreValue', { ...valueForm, sortOrder: Number(valueForm.sortOrder) }, () =>
                        setValueForm({ title: '', description: '', iconName: '', sortOrder: '0' })
                      );
                    }}
                    className="grid grid-cols-1 md:grid-cols-2 gap-4"
                  >
                    <FormField label="Title" required>
                      <Input required value={valueForm.title} onChange={(e) => setValueForm({ ...valueForm, title: e.target.value })} />
                    </FormField>
                    <FormField label="Description" required>
                      <Input required value={valueForm.description} onChange={(e) => setValueForm({ ...valueForm, description: e.target.value })} />
                    </FormField>
                    <div className="md:col-span-2">
                      <Button type="submit" disabled={isSaving}>Add Value</Button>
                    </div>
                  </form>
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <CardTitle>Core Values ({cms?.coreValues.length ?? 0})</CardTitle>
                </CardHeader>
                <CardContent>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Title</TableHead>
                        <TableHead>Description</TableHead>
                        <TableHead>Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {(cms?.coreValues ?? []).map((v) => (
                        <TableRow key={v.id}>
                          <TableCell className="font-medium">{v.title}</TableCell>
                          <TableCell>{v.description}</TableCell>
                          <TableCell className="flex gap-2">
                            <Button size="sm" variant="outline" onClick={() => toggleActive('CoreValue', v.id, !v.isActive)}>
                              {v.isActive ? 'Hide' : 'Show'}
                            </Button>
                            <Button size="sm" variant="destructive" onClick={() => deleteEntity('CoreValue', v.id)}>
                              Delete
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            </div>
          )}

          {tab === 'team' && (
            <div className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle>Add Team Member</CardTitle>
                </CardHeader>
                <CardContent>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void saveEntity('TeamMember', { ...teamForm, sortOrder: Number(teamForm.sortOrder) }, () =>
                        setTeamForm({ name: '', role: '', bio: '', imageUrl: '', sortOrder: '0' })
                      );
                    }}
                    className="grid grid-cols-1 md:grid-cols-2 gap-4"
                  >
                    <FormField label="Name" required>
                      <Input required value={teamForm.name} onChange={(e) => setTeamForm({ ...teamForm, name: e.target.value })} />
                    </FormField>
                    <FormField label="Role" required>
                      <Input required value={teamForm.role} onChange={(e) => setTeamForm({ ...teamForm, role: e.target.value })} />
                    </FormField>
                    <FormField label="Bio" className="md:col-span-2">
                      <Textarea rows={2} value={teamForm.bio} onChange={(e) => setTeamForm({ ...teamForm, bio: e.target.value })} />
                    </FormField>
                    <div className="md:col-span-2">
                      <Button type="submit" disabled={isSaving}>Add Team Member</Button>
                    </div>
                  </form>
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <CardTitle>Team Members ({cms?.teamMembers.length ?? 0})</CardTitle>
                </CardHeader>
                <CardContent>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Name</TableHead>
                        <TableHead>Role</TableHead>
                        <TableHead>Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {(cms?.teamMembers ?? []).map((tm) => (
                        <TableRow key={tm.id}>
                          <TableCell className="font-medium">{tm.name}</TableCell>
                          <TableCell>{tm.role}</TableCell>
                          <TableCell className="flex gap-2">
                            <Button size="sm" variant="outline" onClick={() => toggleActive('TeamMember', tm.id, !tm.isActive)}>
                              {tm.isActive ? 'Hide' : 'Show'}
                            </Button>
                            <Button size="sm" variant="destructive" onClick={() => deleteEntity('TeamMember', tm.id)}>
                              Delete
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            </div>
          )}

          {tab === 'work' && (
            <div className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle>Add Work Category</CardTitle>
                </CardHeader>
                <CardContent>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void saveEntity('WorkCategory', { name: categoryName }, () => setCategoryName(''));
                    }}
                    className="flex gap-2 max-w-md"
                  >
                    <Input required placeholder="e.g. Education" value={categoryName} onChange={(e) => setCategoryName(e.target.value)} />
                    <Button type="submit" disabled={isSaving}>Add Category</Button>
                  </form>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Add Work Item / Program</CardTitle>
                </CardHeader>
                <CardContent>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void saveEntity('WorkItem', workForm, () =>
                        setWorkForm((p) => ({ ...p, title: '', description: '', imageUrl: '' }))
                      );
                    }}
                    className="space-y-4 max-w-xl"
                  >
                    <FormField label="Category" required>
                      <Select value={workForm.categoryId} onValueChange={(v) => setWorkForm({ ...workForm, categoryId: v })}>
                        <SelectTrigger><SelectValue placeholder="Select category" /></SelectTrigger>
                        <SelectContent>
                          {(cms?.workCategories ?? []).map((c) => (
                            <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </FormField>
                    <FormField label="Title" required>
                      <Input required value={workForm.title} onChange={(e) => setWorkForm({ ...workForm, title: e.target.value })} />
                    </FormField>
                    <FormField label="Description" required>
                      <Textarea rows={3} required value={workForm.description} onChange={(e) => setWorkForm({ ...workForm, description: e.target.value })} />
                    </FormField>
                    <FormField label="Program Image URL (or upload)">
                      <Input
                        value={workForm.imageUrl}
                        onChange={(e) => setWorkForm({ ...workForm, imageUrl: e.target.value })}
                        placeholder="https://... or /images/cms/..."
                      />
                      <Input
                        type="file"
                        accept="image/*"
                        className="mt-2"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          try {
                            const url = await uploadCmsImage(file);
                            setWorkForm((p) => ({ ...p, imageUrl: url }));
                            toast({ title: 'Uploaded', description: 'Work item image uploaded.' });
                          } catch (err) {
                            toast({ title: 'Error', description: err instanceof Error ? err.message : 'Upload failed', variant: 'destructive' });
                          }
                        }}
                      />
                    </FormField>
                    <Button type="submit" disabled={isSaving || !workForm.categoryId}>Add Work Item</Button>
                  </form>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Work Items ({cms?.workItems.length ?? 0})</CardTitle>
                </CardHeader>
                <CardContent>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Title</TableHead>
                        <TableHead>Category</TableHead>
                        <TableHead>Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {(cms?.workItems ?? []).map((w) => (
                        <TableRow key={w.id}>
                          <TableCell className="font-medium">{w.title}</TableCell>
                          <TableCell>{w.category.name}</TableCell>
                          <TableCell className="flex gap-2">
                            <Button size="sm" variant="outline" onClick={() => toggleActive('WorkItem', w.id, !w.isActive)}>
                              {w.isActive ? 'Hide' : 'Show'}
                            </Button>
                            <Button size="sm" variant="destructive" onClick={() => deleteEntity('WorkItem', w.id)}>
                              Delete
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            </div>
          )}

          {tab === 'seo' && (
            <div className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle>SEO Settings</CardTitle>
                </CardHeader>
                <CardContent>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void saveEntity('SeoSetting', seoForm);
                    }}
                    className="space-y-4 max-w-xl"
                  >
                    <FormField label="Page Path" required>
                      <Input required className="font-mono text-xs" value={seoForm.pagePath} onChange={(e) => setSeoForm({ ...seoForm, pagePath: e.target.value })} placeholder="/ or /about" />
                    </FormField>
                    <FormField label="Meta Title">
                      <Input value={seoForm.metaTitle} onChange={(e) => setSeoForm({ ...seoForm, metaTitle: e.target.value })} />
                    </FormField>
                    <FormField label="Meta Description">
                      <Textarea rows={2} value={seoForm.metaDescription} onChange={(e) => setSeoForm({ ...seoForm, metaDescription: e.target.value })} />
                    </FormField>
                    <Button type="submit" disabled={isSaving}>Save SEO</Button>
                  </form>
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <CardTitle>Configured SEO Paths</CardTitle>
                </CardHeader>
                <CardContent>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Path</TableHead>
                        <TableHead>Meta Title</TableHead>
                        <TableHead>Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {(cms?.seoSettings ?? []).map((s) => (
                        <TableRow key={s.id}>
                          <TableCell className="font-mono">{s.pagePath}</TableCell>
                          <TableCell>{s.metaTitle || '-'}</TableCell>
                          <TableCell>
                            <Button size="sm" variant="destructive" onClick={() => deleteEntity('SeoSetting', s.id)}>
                              Delete
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            </div>
          )}
        </>
      )}
    </div>
  );
}
