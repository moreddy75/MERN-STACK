/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useState } from 'react';
import {
  ApiError,
  api,
  type DeliverablePayload,
  type InvoicePayload,
  type ProjectPayload,
} from './api/client';
import { DeliverableFormModal } from './components/DeliverableFormModal';
import { DeliverablesView } from './components/DeliverablesView';
import { InvoiceFormModal } from './components/InvoiceFormModal';
import { InvoicePreviewModal } from './components/InvoicePreviewModal';
import { InvoicesView } from './components/InvoicesView';
import { OverviewView } from './components/OverviewView';
import { ProjectDetailView } from './components/ProjectDetailView';
import { ProjectFormModal } from './components/ProjectFormModal';
import { ProjectsView } from './components/ProjectsView';
import { Sidebar, type WorkspaceTab } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import type {
  Deliverable,
  DeliverableStatus,
  Invoice,
  InvoiceStatus,
  Project,
  SummaryResponse,
} from './types/domain';

export default function App() {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('overview');
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  // Core data states
  const [summary, setSummary] = useState<SummaryResponse | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [deliverables, setDeliverables] = useState<Deliverable[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);

  const [projectDetail, setProjectDetail] = useState<{
    project: Project;
    deliverables: Deliverable[];
    invoices: Invoice[];
  } | null>(null);

  // Filter states
  const [projectStatusFilter, setProjectStatusFilter] = useState('all');
  const [projectSearch, setProjectSearch] = useState('');

  const [delivStatusFilter, setDelivStatusFilter] = useState('all');
  const [delivPriorityFilter, setDelivPriorityFilter] = useState('all');
  const [delivProjectFilter, setDelivProjectFilter] = useState('all');
  const [delivSearch, setDelivSearch] = useState('');

  const [invoiceStatusFilter, setInvoiceStatusFilter] = useState('all');
  const [invoiceSearch, setInvoiceSearch] = useState('');

  // Loading & error states
  const [loading, setLoading] = useState(true);
  const [bannerError, setBannerError] = useState<string | null>(null);

  // Modals
  const [projectModalOpen, setProjectModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<Project | null>(null);

  const [delivModalOpen, setDelivModalOpen] = useState(false);
  const [editingDeliv, setEditingDeliv] = useState<Deliverable | null>(null);
  const [delivDefaultProjectId, setDelivDefaultProjectId] = useState<string | undefined>(undefined);

  const [invoiceModalOpen, setInvoiceModalOpen] = useState(false);
  const [invoiceDefaultProjectId, setInvoiceDefaultProjectId] = useState<string | undefined>(
    undefined,
  );
  const [invoicePreselectedDeliverables, setInvoicePreselectedDeliverables] = useState<
    Deliverable[] | undefined
  >(undefined);
  const [previewInvoice, setPreviewInvoice] = useState<Invoice | null>(null);

  const refreshSummary = useCallback(async () => {
    const res = await api.getSummary();
    setSummary(res);
  }, []);

  const refreshProjects = useCallback(async () => {
    const res = await api.getProjects({
      status: projectStatusFilter,
      search: projectSearch,
    });
    setProjects(res.projects);
  }, [projectStatusFilter, projectSearch]);

  const refreshDeliverables = useCallback(async () => {
    const res = await api.getDeliverables({
      status: delivStatusFilter,
      priority: delivPriorityFilter,
      projectId: delivProjectFilter,
      search: delivSearch,
    });
    setDeliverables(res.deliverables);
  }, [delivStatusFilter, delivPriorityFilter, delivProjectFilter, delivSearch]);

  const refreshInvoices = useCallback(async () => {
    const res = await api.getInvoices({
      status: invoiceStatusFilter,
      search: invoiceSearch,
    });
    setInvoices(res.invoices);
  }, [invoiceStatusFilter, invoiceSearch]);

  const refreshProjectDetail = useCallback(async (id: string) => {
    const res = await api.getProjectDetail(id);
    setProjectDetail(res);
  }, []);

  const refreshAll = useCallback(async () => {
    setLoading(true);
    setBannerError(null);
    try {
      await Promise.all([
        refreshSummary(),
        refreshProjects(),
        refreshDeliverables(),
        refreshInvoices(),
        selectedProjectId ? refreshProjectDetail(selectedProjectId) : Promise.resolve(),
      ]);
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'Unable to reach server API.';
      setBannerError(msg);
    } finally {
      setLoading(false);
    }
  }, [
    refreshSummary,
    refreshProjects,
    refreshDeliverables,
    refreshInvoices,
    refreshProjectDetail,
    selectedProjectId,
  ]);

  useEffect(() => {
    refreshAll();
  }, [refreshAll]);

  const handleOpenProject = async (projectId: string) => {
    setActiveTab('projects');
    setSelectedProjectId(projectId);
    setBannerError(null);
    try {
      await refreshProjectDetail(projectId);
    } catch (err) {
      setBannerError(err instanceof ApiError ? err.message : 'Failed to load project details.');
    }
  };

  const handleSaveProject = async (payload: ProjectPayload, existingId?: string) => {
    if (existingId) {
      await api.updateProject(existingId, payload);
    } else {
      await api.createProject(payload);
    }
    await refreshAll();
  };

  const handleDeleteProject = async (projectId: string) => {
    setBannerError(null);
    try {
      await api.deleteProject(projectId);
      if (selectedProjectId === projectId) {
        setSelectedProjectId(null);
        setProjectDetail(null);
      }
      await refreshAll();
    } catch (err) {
      setBannerError(err instanceof ApiError ? err.message : 'Unable to delete project.');
    }
  };

  const handleSaveDeliverable = async (payload: DeliverablePayload, existingId?: string) => {
    if (existingId) {
      await api.updateDeliverable(existingId, payload);
    } else {
      await api.createDeliverable(payload);
    }
    await refreshAll();
  };

  const handleChangeDeliverableStatus = async (id: string, status: DeliverableStatus) => {
    setBannerError(null);
    try {
      await api.updateDeliverable(id, { status });
      await refreshAll();
    } catch (err) {
      setBannerError(err instanceof ApiError ? err.message : 'Failed to update status.');
    }
  };

  const handleLogHours = async (id: string, addHours: number) => {
    setBannerError(null);
    try {
      await api.updateDeliverable(id, { addHours });
      await refreshAll();
    } catch (err) {
      setBannerError(err instanceof ApiError ? err.message : 'Failed to log hours.');
    }
  };

  const handleDeleteDeliverable = async (id: string) => {
    setBannerError(null);
    try {
      await api.deleteDeliverable(id);
      await refreshAll();
    } catch (err) {
      setBannerError(err instanceof ApiError ? err.message : 'Failed to delete deliverable.');
    }
  };

  const handleCreateInvoice = async (payload: InvoicePayload) => {
    await api.createInvoice(payload);
    await refreshAll();
  };

  const handleUpdateInvoiceStatus = async (id: string, status: InvoiceStatus) => {
    setBannerError(null);
    try {
      const res = await api.updateInvoiceStatus(id, status);
      if (previewInvoice?.id === id) {
        setPreviewInvoice(res.invoice);
      }
      await refreshAll();
    } catch (err) {
      setBannerError(err instanceof ApiError ? err.message : 'Failed to update invoice status.');
    }
  };

  const handleDeleteInvoice = async (id: string) => {
    setBannerError(null);
    try {
      await api.deleteInvoice(id);
      await refreshAll();
    } catch (err) {
      setBannerError(err instanceof ApiError ? err.message : 'Failed to delete draft invoice.');
    }
  };

  const openNewDeliverableModal = (projectId?: string) => {
    setEditingDeliv(null);
    setDelivDefaultProjectId(projectId);
    setDelivModalOpen(true);
  };

  const openNewInvoiceModal = (projectId?: string, unbilled?: Deliverable[]) => {
    setInvoiceDefaultProjectId(projectId);
    setInvoicePreselectedDeliverables(unbilled);
    setInvoiceModalOpen(true);
  };

  // Contextual TopBar breadcrumbs & primary CTA
  const breadcrumbs: Array<{ label: string; onClick?: () => void }> = [
    {
      label: 'Workspace',
      onClick: () => {
        setActiveTab('overview');
        setSelectedProjectId(null);
      },
    },
  ];

  if (activeTab === 'overview') {
    breadcrumbs.push({ label: 'Overview' });
  } else if (activeTab === 'projects') {
    breadcrumbs.push({
      label: 'Projects',
      onClick: selectedProjectId
        ? () => {
            setSelectedProjectId(null);
            setProjectDetail(null);
          }
        : undefined,
    });
    if (selectedProjectId && projectDetail?.project) {
      breadcrumbs.push({ label: projectDetail.project.name });
    }
  } else if (activeTab === 'deliverables') {
    breadcrumbs.push({ label: 'Deliverables' });
  } else if (activeTab === 'invoices') {
    breadcrumbs.push({ label: 'Invoices' });
  }

  let primaryActionLabel = 'New Project';
  let onPrimaryAction = () => {
    setEditingProject(null);
    setProjectModalOpen(true);
  };

  if (activeTab === 'deliverables') {
    primaryActionLabel = 'New Deliverable';
    onPrimaryAction = () => openNewDeliverableModal();
  } else if (activeTab === 'invoices') {
    primaryActionLabel = 'Create Invoice';
    onPrimaryAction = () => openNewInvoiceModal();
  } else if (activeTab === 'projects' && selectedProjectId) {
    primaryActionLabel = 'Add Deliverable';
    onPrimaryAction = () => openNewDeliverableModal(selectedProjectId);
  }

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={(tab) => {
          setActiveTab(tab);
          if (tab !== 'projects') {
            setSelectedProjectId(null);
          }
        }}
        mobileOpen={mobileNavOpen}
        onCloseMobile={() => setMobileNavOpen(false)}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <TopBar
          breadcrumbs={breadcrumbs}
          primaryActionLabel={primaryActionLabel}
          onPrimaryAction={onPrimaryAction}
          onOpenMobileNav={() => setMobileNavOpen(true)}
        />

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 sm:py-8 max-w-7xl w-full mx-auto">
          {bannerError && (
            <div
              role="alert"
              className="mb-6 px-4 py-3 bg-red-50 border border-red-200 rounded-lg flex items-center justify-between gap-4 no-print"
            >
              <p className="text-xs font-medium text-red-800">{bannerError}</p>
              <div className="flex items-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={refreshAll}
                  className="text-xs font-medium text-red-900 underline"
                >
                  Retry
                </button>
                <button
                  type="button"
                  onClick={() => setBannerError(null)}
                  className="text-xs text-red-700 hover:text-red-900"
                >
                  Dismiss
                </button>
              </div>
            </div>
          )}

          {activeTab === 'overview' && (
            <OverviewView
              summary={summary}
              loading={loading}
              onOpenProject={handleOpenProject}
              onNavigateTab={(tab) => {
                setActiveTab(tab);
                setSelectedProjectId(null);
              }}
              onCreateProject={() => {
                setEditingProject(null);
                setProjectModalOpen(true);
              }}
            />
          )}

          {activeTab === 'projects' && !selectedProjectId && (
            <ProjectsView
              projects={projects}
              loading={loading}
              statusFilter={projectStatusFilter}
              onStatusFilterChange={setProjectStatusFilter}
              searchQuery={projectSearch}
              onSearchQueryChange={setProjectSearch}
              onSelectProject={handleOpenProject}
              onEditProject={(project) => {
                setEditingProject(project);
                setProjectModalOpen(true);
              }}
              onDeleteProject={handleDeleteProject}
              onCreateProject={() => {
                setEditingProject(null);
                setProjectModalOpen(true);
              }}
            />
          )}

          {activeTab === 'projects' && selectedProjectId && projectDetail && (
            <ProjectDetailView
              project={projectDetail.project}
              deliverables={projectDetail.deliverables}
              invoices={projectDetail.invoices}
              loading={loading}
              onBack={() => {
                setSelectedProjectId(null);
                setProjectDetail(null);
              }}
              onEditProject={(project) => {
                setEditingProject(project);
                setProjectModalOpen(true);
              }}
              onAddDeliverable={(projId) => openNewDeliverableModal(projId)}
              onEditDeliverable={(deliv) => {
                setEditingDeliv(deliv);
                setDelivDefaultProjectId(deliv.projectId);
                setDelivModalOpen(true);
              }}
              onChangeDeliverableStatus={handleChangeDeliverableStatus}
              onLogHours={handleLogHours}
              onDeleteDeliverable={handleDeleteDeliverable}
              onGenerateInvoice={(proj, unbilled) => openNewInvoiceModal(proj.id, unbilled)}
              onInspectInvoice={(inv) =>
                setPreviewInvoice({
                  ...inv,
                  project: {
                    id: projectDetail.project.id,
                    name: projectDetail.project.name,
                    clientName: projectDetail.project.clientName,
                    clientEmail: projectDetail.project.clientEmail,
                  },
                })
              }
            />
          )}

          {activeTab === 'deliverables' && (
            <DeliverablesView
              deliverables={deliverables}
              projects={projects}
              loading={loading}
              statusFilter={delivStatusFilter}
              onStatusFilterChange={setDelivStatusFilter}
              priorityFilter={delivPriorityFilter}
              onPriorityFilterChange={setDelivPriorityFilter}
              projectFilter={delivProjectFilter}
              onProjectFilterChange={setDelivProjectFilter}
              searchQuery={delivSearch}
              onSearchQueryChange={setDelivSearch}
              onChangeStatus={handleChangeDeliverableStatus}
              onLogHours={handleLogHours}
              onEditDeliverable={(deliv) => {
                setEditingDeliv(deliv);
                setDelivDefaultProjectId(deliv.projectId);
                setDelivModalOpen(true);
              }}
              onDeleteDeliverable={handleDeleteDeliverable}
              onCreateDeliverable={() => openNewDeliverableModal()}
              onOpenProject={handleOpenProject}
            />
          )}

          {activeTab === 'invoices' && (
            <InvoicesView
              invoices={invoices}
              loading={loading}
              statusFilter={invoiceStatusFilter}
              onStatusFilterChange={setInvoiceStatusFilter}
              searchQuery={invoiceSearch}
              onSearchQueryChange={setInvoiceSearch}
              onInspectInvoice={(inv) => setPreviewInvoice(inv)}
              onUpdateInvoiceStatus={handleUpdateInvoiceStatus}
              onDeleteInvoice={handleDeleteInvoice}
              onCreateInvoice={() => openNewInvoiceModal()}
            />
          )}
        </main>
      </div>

      <ProjectFormModal
        open={projectModalOpen}
        initialProject={editingProject}
        onClose={() => setProjectModalOpen(false)}
        onSubmit={handleSaveProject}
      />

      <DeliverableFormModal
        open={delivModalOpen}
        projects={projects}
        defaultProjectId={delivDefaultProjectId}
        initialDeliverable={editingDeliv}
        onClose={() => setDelivModalOpen(false)}
        onSubmit={handleSaveDeliverable}
      />

      <InvoiceFormModal
        open={invoiceModalOpen}
        projects={projects}
        defaultProjectId={invoiceDefaultProjectId}
        preselectedDeliverables={invoicePreselectedDeliverables}
        onClose={() => setInvoiceModalOpen(false)}
        onSubmit={handleCreateInvoice}
      />

      <InvoicePreviewModal
        invoice={previewInvoice}
        onClose={() => setPreviewInvoice(null)}
        onUpdateStatus={handleUpdateInvoiceStatus}
      />
    </div>
  );
}
