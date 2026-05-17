import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { DndProvider } from 'react-dnd';
import { HTML5Backend } from 'react-dnd-html5-backend';
import { Input } from 'antd';
import { SearchOutlined, PlusOutlined } from '@ant-design/icons';
import TabTreeView from './TabTreeView';
import WorkspaceListView from './WorkspaceListView';
import WorkspacePreviewView from './WorkspacePreviewView';
import WorkspaceToolbar from './WorkspaceToolbar';
import TabTreeNode from '../util/TabTreeNode';
import TabSequenceHelper from '../util/TabSequenceHelper';
import DragPreviewLayer from './DragPreviewLayer';
import useInputMode from '../hooks/useInputMode';
import useTabData from '../hooks/useTabData';
import useKeyboardNavigation from '../hooks/useKeyboardNavigation';
import useTabActions from '../hooks/useTabActions';
import useWorkspace from '../hooks/useWorkspace';
import UpgradeGuide from './UpgradeGuide';
import { t } from '../util/i18n';

/**
 * Main TabTree component - displays browser tabs in a tree structure
 */
export default function TabTree({ chrome, initializer, panelMode = 'popup' }) {
    const searchFieldRef = useRef(null);
    const containerRef = useRef(null);
    const searchInputInComposition = useRef(false);
    const groupEditingRef = useRef(false);

    const onGroupEditingChange = useCallback((isEditing) => {
        groupEditingRef.current = isEditing;
    }, []);

    useInputMode();

    const {
        rootNode,
        bookmarkRootNode,
        selectedTab,
        setSelectedTab,
        keyword,
        setKeyword,
        refreshRootNode,
    } = useTabData(initializer, chrome);

    const [collapsedTabs, setCollapsedTabs] = useState(new Set());
    const [tabMarks, setTabMarks] = useState(new Map());
    const [tabNotes, setTabNotes] = useState(new Map());

    useEffect(() => {
        if (!rootNode) return;
        setCollapsedTabs(prev => {
            const next = new Set(prev);
            for (const child of rootNode.children) {
                if (child.tab?.isGroup) {
                    if (child.groupInfo?.collapsed) {
                        next.add(child.tab.id);
                    } else {
                        next.delete(child.tab.id);
                    }
                }
            }
            return next;
        });
    }, [rootNode]);

    const tabSequenceHelper = useMemo(
        () => new TabSequenceHelper(rootNode, bookmarkRootNode, new TabTreeNode()),
        [rootNode, bookmarkRootNode]
    );

    useEffect(() => {
        tabSequenceHelper.refreshQueue(rootNode, bookmarkRootNode, new TabTreeNode());
        tabSequenceHelper.setCurrentIdx(selectedTab);
    }, [rootNode, bookmarkRootNode, selectedTab, tabSequenceHelper]);

    const {
        onContainerClick,
        onCloseAllTabs,
        onCloseTab,
        onMarkTab,
        onUpdateNote,
        onToggleCollapse,
        onGroupUpdate,
        onTabDrop,
        onTabDragOut,
        onNewGroup,
        onUngroup,
        onCloseGroupTabs,
        handleSearchChange,
        onTabItemSelected,
    } = useTabActions({
        chrome,
        initializer,
        rootNode,
        keyword,
        setKeyword,
        refreshRootNode,
        setSelectedTab,
        containerRef,
        collapsedTabs,
        setCollapsedTabs,
        tabMarks,
        setTabMarks,
        tabNotes,
        setTabNotes,
    });

    const { focusSearchField } = useKeyboardNavigation({
        tabSequenceHelper,
        selectedTab,
        setSelectedTab,
        onContainerClick,
        onCloseAllTabs,
        rootNode,
        searchFieldRef,
        searchInputInComposition,
        collapsedTabs,
        onToggleCollapse,
        groupEditingRef,
    });

    useEffect(() => {
        refreshRootNode();
        focusSearchField();
    }, [refreshRootNode, focusSearchField]);

    useEffect(() => {
        if (panelMode !== 'sidepanel') return;
        const handleWindowFocus = () => {
            focusSearchField();
        };
        window.addEventListener('focus', handleWindowFocus);
        return () => window.removeEventListener('focus', handleWindowFocus);
    }, [panelMode, focusSearchField]);

    const showBookmarks = bookmarkRootNode.children.length > 0;
    const showBookmarkTitle = rootNode.children.length > 0;
    const showSearchTip = rootNode.children.length === 0 && bookmarkRootNode.children.length === 0;

    const ws = useWorkspace(chrome, tabMarks, setTabMarks, tabNotes, setTabNotes);

    const isSidepanel = panelMode === 'sidepanel';

    const onWorkspaceChanged = useCallback((changes) => {
        if (ws.wsPreview && changes) {
            ws.setWsPreview?.(prev => prev ? { ...prev, ...changes } : prev);
        }
    }, [ws]);

    const renderContent = () => {
        if (ws.wsView === 'preview') {
            return (
                <div className="tabTreeViewContainer" ref={containerRef}>
                    <WorkspacePreviewView
                        wsPreview={ws.wsPreview}
                        chrome={chrome}
                        onRestoreWorkspace={ws.handleRestoreWorkspace}
                        wsRestoring={ws.wsRestoring}
                        onGroupEditingChange={onGroupEditingChange}
                        onWorkspaceChanged={onWorkspaceChanged}
                    />
                </div>
            );
        }

        if (ws.wsView === 'list') {
            return (
                <div className="tabTreeViewContainer ws-list-container" ref={containerRef}>
                    <WorkspaceListView
                        wsList={ws.wsList}
                        onOpenPreview={ws.handleOpenPreview}
                        onRestoreFromList={ws.handleRestoreFromList}
                        wsRestoring={ws.wsRestoring}
                        wsDeleteConfirmId={ws.wsDeleteConfirmId}
                        setWsDeleteConfirmId={ws.setWsDeleteConfirmId}
                        onDeleteWorkspace={ws.handleDeleteWorkspace}
                    />
                </div>
            );
        }

        return (
            <div className="tabTreeViewContainer" ref={containerRef}>
                <TabTreeView
                    onTabItemSelected={onTabItemSelected}
                    selectedTabId={selectedTab.id}
                    rootNode={rootNode}
                    keyword={keyword}
                    onContainerClick={onContainerClick}
                    onClosedButtonClick={onCloseAllTabs}
                    onTabDrop={onTabDrop}
                    collapsedTabs={collapsedTabs}
                    onToggleCollapse={onToggleCollapse}
                    onGroupUpdate={onGroupUpdate}
                    onGroupEditingChange={onGroupEditingChange}
                    panelMode={panelMode}
                    onCloseTab={onCloseTab}
                    onMarkTab={onMarkTab}
                    tabMarks={tabMarks}
                    onUpdateNote={onUpdateNote}
                    tabNotes={tabNotes}
                    onTabDragOut={onTabDragOut}
                    onNewGroup={onNewGroup}
                    onUngroup={onUngroup}
                    onCloseGroupTabs={onCloseGroupTabs}
                />

                {showBookmarks && (
                    <div>
                        {showBookmarkTitle && (
                            <div className="splitLabel">
                                <span>{t('bookmarkAndSearch')}</span>
                            </div>
                        )}
                        <TabTreeView
                            onTabItemSelected={onTabItemSelected}
                            selectedTabId={selectedTab.id}
                            rootNode={bookmarkRootNode}
                            onContainerClick={onContainerClick}
                            keyword={keyword}
                        />
                    </div>
                )}

                {showSearchTip && (
                    <div className="operationTip">
                        <span className="kbd">{t('enterKey')}</span>
                        <span> {t('searchOnInternet')}</span>
                    </div>
                )}
            </div>
        );
    };

    return (
        <DndProvider backend={HTML5Backend}>
            <DragPreviewLayer />
            <div className="outContainer">
                <UpgradeGuide chrome={chrome} panelMode={panelMode} />
                <div className="filter-bar">
                    <Input
                        className="filter-input"
                        onChange={handleSearchChange}
                        onCompositionStart={() => { searchInputInComposition.current = true; }}
                        onCompositionEnd={() => { searchInputInComposition.current = false; }}
                        ref={searchFieldRef}
                        placeholder={t('filterPlaceholder')}
                        prefix={<SearchOutlined />}
                        autoFocus
                    />
                    {isSidepanel && (
                        <button
                            className="filter-bar-btn"
                            title={t('newTab')}
                            onClick={() => chrome.tabs.create({})}
                        >
                            <PlusOutlined />
                        </button>
                    )}
                </div>

                {renderContent()}

                {isSidepanel && (
                    <WorkspaceToolbar
                        chrome={chrome}
                        wsView={ws.wsView}
                        wsSaving={ws.wsSaving}
                        wsSaveName={ws.wsSaveName}
                        setWsSaveName={ws.setWsSaveName}
                        wsSaveInputRef={ws.wsSaveInputRef}
                        wsSaveStatus={ws.wsSaveStatus}
                        groupEditingRef={groupEditingRef}
                        onConfirmSave={ws.handleConfirmSave}
                        onCancelSave={ws.handleCancelSave}
                        onSaveKeyDown={ws.handleSaveKeyDown}
                        onBackFromPreview={ws.handleBackFromPreview}
                        onBackFromList={ws.handleBackFromList}
                        onViewWorkspaces={ws.handleViewWorkspaces}
                        onStartSave={ws.handleStartSave}
                    />
                )}
            </div>
        </DndProvider>
    );
}
