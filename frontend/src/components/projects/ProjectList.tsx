import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Project } from 'shared/types';
import { ProjectFormDialog } from '@/components/dialogs/projects/ProjectFormDialog';
import {
  AlertCircle,
  CheckCircle2,
  FolderOpen,
  Loader2,
  Plus,
} from 'lucide-react';
import ProjectCard from '@/components/projects/ProjectCard.tsx';
import { useKeyCreate, Scope } from '@/keyboard';
import { useProjects } from '@/hooks/useProjects';
import { fileSystemApi, projectsApi } from '@/lib/api';
import { FolderPickerDialog } from '@/components/dialogs/shared/FolderPickerDialog';

function normalizeRepoPath(path: string): string {
  return path.replace(/\\/g, '/').replace(/\/+$/, '').toLowerCase();
}

export function ProjectList() {
  const navigate = useNavigate();
  const { t } = useTranslation('projects');
  const { projects, isLoading, error: projectsError } = useProjects();
  const [error, setError] = useState('');
  const [importMessage, setImportMessage] = useState('');
  const [isImportingFolder, setIsImportingFolder] = useState(false);
  const [focusedProjectId, setFocusedProjectId] = useState<string | null>(null);

  const handleCreateProject = async () => {
    try {
      setError('');
      setImportMessage('');
      const result = await ProjectFormDialog.show({});
      if (result.status === 'saved') return;
    } catch (error) {
      // User cancelled - do nothing
    }
  };

  const handleLoadProjectsFromFolder = async () => {
    setError('');
    setImportMessage('');

    const selectedFolder = await FolderPickerDialog.show({
      title: 'Select Projects Folder',
      description: 'Choose a folder to scan for git repositories',
    });

    if (!selectedFolder) {
      return;
    }

    setIsImportingFolder(true);

    try {
      const discoveredRepos = await fileSystemApi.listGitRepos(selectedFolder);

      if (discoveredRepos.length === 0) {
        setImportMessage('No git repositories were found in the selected folder.');
        return;
      }

      const existingRepoPaths = new Set<string>();

      const reposPerProject = await Promise.all(
        projects.map(async (project) => {
          try {
            return await projectsApi.getRepositories(project.id);
          } catch {
            return [];
          }
        })
      );

      reposPerProject.flat().forEach((repo) => {
        existingRepoPaths.add(normalizeRepoPath(repo.path));
      });

      const seenInSelection = new Set<string>();
      let importedCount = 0;
      let skippedCount = 0;
      let failedCount = 0;

      for (const repoEntry of discoveredRepos) {
        const normalizedPath = normalizeRepoPath(repoEntry.path);

        if (
          existingRepoPaths.has(normalizedPath) ||
          seenInSelection.has(normalizedPath)
        ) {
          skippedCount += 1;
          continue;
        }

        seenInSelection.add(normalizedPath);

        try {
          await projectsApi.create({
            name: repoEntry.name,
            repositories: [
              {
                display_name: repoEntry.name,
                git_repo_path: repoEntry.path,
              },
            ],
          });
          existingRepoPaths.add(normalizedPath);
          importedCount += 1;
        } catch (err) {
          const message = err instanceof Error ? err.message.toLowerCase() : '';
          if (message.includes('duplicate') || message.includes('already exists')) {
            skippedCount += 1;
            existingRepoPaths.add(normalizedPath);
          } else {
            failedCount += 1;
          }
        }
      }

      if (failedCount > 0) {
        setError(
          `Imported ${importedCount} project(s), skipped ${skippedCount} duplicate(s), and failed to import ${failedCount} project(s).`
        );
        return;
      }

      setImportMessage(
        importedCount > 0
          ? `Imported ${importedCount} project(s). Skipped ${skippedCount} duplicate project(s).`
          : `No new projects were imported. Skipped ${skippedCount} duplicate project(s).`
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to load projects from folder'
      );
    } finally {
      setIsImportingFolder(false);
    }
  };

  // Semantic keyboard shortcut for creating new project
  useKeyCreate(handleCreateProject, { scope: Scope.PROJECTS });

  const handleEditProject = (project: Project) => {
    navigate(`/settings/projects?projectId=${project.id}`);
  };

  // Set initial focus when projects are loaded
  useEffect(() => {
    if (projects.length === 0) {
      setFocusedProjectId(null);
      return;
    }

    if (!focusedProjectId || !projects.some((p) => p.id === focusedProjectId)) {
      setFocusedProjectId(projects[0].id);
    }
  }, [projects, focusedProjectId]);

  return (
    <div className="space-y-6 p-8 pb-16 md:pb-8 h-full overflow-auto">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">{t('title')}</h1>
          <p className="text-muted-foreground">{t('subtitle')}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            onClick={handleLoadProjectsFromFolder}
            disabled={isImportingFolder}
          >
            {isImportingFolder ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <FolderOpen className="mr-2 h-4 w-4" />
            )}
            {isImportingFolder ? 'Loading Folder...' : 'Load Folder'}
          </Button>
          <Button onClick={handleCreateProject} disabled={isImportingFolder}>
            <Plus className="mr-2 h-4 w-4" />
            {t('createProject')}
          </Button>
        </div>
      </div>

      {(error || projectsError) && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            {error || projectsError?.message || t('errors.fetchFailed')}
          </AlertDescription>
        </Alert>
      )}

      {importMessage && (
        <Alert variant="success">
          <CheckCircle2 className="h-4 w-4" />
          <AlertDescription>{importMessage}</AlertDescription>
        </Alert>
      )}

      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          {t('loading')}
        </div>
      ) : projects.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-lg bg-muted">
              <Plus className="h-6 w-6" />
            </div>
            <h3 className="mt-4 text-lg font-semibold">{t('empty.title')}</h3>
            <p className="mt-2 text-sm text-muted-foreground">
              {t('empty.description')}
            </p>
            <Button className="mt-4" onClick={handleCreateProject}>
              <Plus className="mr-2 h-4 w-4" />
              {t('empty.createFirst')}
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {projects.map((project) => (
            <ProjectCard
              key={project.id}
              project={project}
              isFocused={focusedProjectId === project.id}
              setError={setError}
              onEdit={handleEditProject}
            />
          ))}
        </div>
      )}
    </div>
  );
}
