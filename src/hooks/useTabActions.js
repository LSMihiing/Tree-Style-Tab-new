import { useCallback } from 'react';
import { findNodeByTabId, getSubtreeTabIds, getMaxIndexInSubtree } from '../util/TreeNodeUtils';

/**
 * Custom hook that aggregates all tab action handlers.
 * Extracts event handler logic from TabTree component.
 */
const useTabActions = ({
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
}) => {
    const searchByGoogle = useCallback((query) => {
        if (!query || query.trim() === '') return;
        const encodedQuery = encodeURIComponent(query);
        const url = `https://www.google.com/search?q=${encodedQuery}`;
        chrome.tabs.create({ url });
    }, [chrome.tabs]);

    const onContainerClick = useCallback((tab) => {
        const noTabSelected = !tab || tab.id === -1;

        if (noTabSelected) {
            searchByGoogle(keyword);
        } else if (tab.isBookmark) {
            chrome.tabs.create({ url: tab.url });
        } else if (tab.isGoogleSearch) {
            searchByGoogle(tab.title);
        } else {
            chrome.tabs.update(tab.id, { active: true });
        }
        if (window.parent !== window) {
            window.parent.postMessage({ type: 'tst-close-overlay' }, '*');
        }
    }, [chrome.tabs, keyword, searchByGoogle]);

    const onCloseAllTabs = useCallback((node) => {
        if (!node) return;
        const tabIds = node.getAllTabIds();
        if (tabIds.length === 0) return;
        chrome.tabs.remove(tabIds);
    }, [chrome.tabs]);

    const onCloseTab = useCallback((tabId) => {
        chrome.tabs.remove(tabId);
    }, [chrome.tabs]);

    const onMarkTab = useCallback((tabId, emoji) => {
        setTabMarks(prev => {
            const next = new Map(prev);
            if (emoji) {
                next.set(tabId, emoji);
            } else {
                next.delete(tabId);
            }
            return next;
        });
    }, [setTabMarks]);

    const onUpdateNote = useCallback((tabId, note) => {
        setTabNotes(prev => {
            const next = new Map(prev);
            if (note) {
                next.set(tabId, note);
            } else {
                next.delete(tabId);
            }
            return next;
        });
    }, [setTabNotes]);

    const onToggleCollapse = useCallback((tabId) => {
        setCollapsedTabs(prev => {
            const next = new Set(prev);
            const willCollapse = !next.has(tabId);
            if (willCollapse) {
                next.add(tabId);
            } else {
                next.delete(tabId);
            }
            const match = String(tabId).match(/^group-(\d+)$/);
            if (match) {
                const groupId = Number(match[1]);
                chrome.tabGroups?.update(groupId, { collapsed: willCollapse });
            }
            return next;
        });
    }, [chrome.tabGroups, setCollapsedTabs]);

    const onGroupUpdate = useCallback(async (groupId, updates) => {
        try {
            await chrome.tabGroups.update(groupId, updates);
        } catch (error) {
            console.error('Failed to update tab group:', error);
        }
    }, [chrome.tabGroups]);

    const onTabDrop = useCallback(async (draggedTabId, targetTabId, targetTab, dropPosition) => {
        try {
            const draggedNode = findNodeByTabId(rootNode, draggedTabId);
            const targetNode = findNodeByTabId(rootNode, targetTabId);
            const draggedIndex = draggedNode?.tab?.index;
            const targetIndex = targetTab?.index;

            if (!draggedNode || !targetNode || draggedIndex === undefined || targetIndex === undefined) {
                console.error('Could not find tab indices');
                if (dropPosition === 'inside') {
                    await initializer.updateTabParent(draggedTabId, targetTabId);
                } else {
                    const tabParentMap = await initializer.getTabParentMap();
                    const targetParentId = tabParentMap[targetTabId] || null;
                    await initializer.updateTabParent(draggedTabId, targetParentId);
                }
                refreshRootNode(keyword);
                return;
            }

            const targetSubtreeMaxIndex = getMaxIndexInSubtree(targetNode);

            const tabParentMap = await initializer.getTabParentMap();
            const draggedParentId = tabParentMap[draggedTabId] || null;
            const targetParentId = tabParentMap[targetTabId] || null;

            const targetGroupId = targetNode.tab.groupId;
            const draggedGroupId = draggedNode.tab.groupId;
            const NO_GROUP = -1;
            const targetInGroup = targetGroupId !== undefined && targetGroupId !== NO_GROUP;
            const draggedInGroup = draggedGroupId !== undefined && draggedGroupId !== NO_GROUP;

            // Update parent relationship
            if (dropPosition === 'inside') {
                if (!targetInGroup && !draggedInGroup && draggedParentId === targetParentId) {
                    // Req 1: Two ungrouped peer tabs forming a group should not change hierarchical relationship
                } else {
                    await initializer.updateTabParent(draggedTabId, targetTabId);
                }
            } else {
                await initializer.updateTabParent(draggedTabId, targetParentId);
            }

            // Collect all tab IDs in the dragged subtree once
            const subtreeTabIds = getSubtreeTabIds(draggedNode);

            // Move all tabs in the subtree to maintain tree ordering
            if (initializer.moveTab) {
                if (draggedIndex < targetIndex) {
                    let moveToIndex;
                    if (dropPosition === 'before') {
                        moveToIndex = targetIndex - 1;
                    } else if (dropPosition === 'after') {
                        moveToIndex = targetSubtreeMaxIndex;
                    } else {
                        moveToIndex = targetIndex;
                    }
                    for (const tabId of subtreeTabIds) {
                        await initializer.moveTab(tabId, moveToIndex);
                    }
                } else {
                    let baseIndex;
                    if (dropPosition === 'before') {
                        baseIndex = targetIndex;
                    } else if (dropPosition === 'after') {
                        baseIndex = targetSubtreeMaxIndex + 1;
                    } else {
                        baseIndex = targetIndex + 1;
                    }
                    for (let i = 0; i < subtreeTabIds.length; i++) {
                        await initializer.moveTab(subtreeTabIds[i], baseIndex + i);
                    }
                }
            }

            if (targetInGroup) {
                await chrome.tabs.group({ tabIds: subtreeTabIds, groupId: targetGroupId });
            } else if (draggedInGroup) {
                if (dropPosition === 'inside') {
                    await chrome.tabs.ungroup(subtreeTabIds);
                    await chrome.tabs.group({ tabIds: [targetTabId, ...subtreeTabIds] });
                } else {
                    await chrome.tabs.ungroup(subtreeTabIds);
                }
            } else if (!targetInGroup && !draggedInGroup && dropPosition === 'inside') {
                await chrome.tabs.group({ tabIds: [targetTabId, ...subtreeTabIds] });
            }

            refreshRootNode(keyword);
        } catch (error) {
            console.error('Failed to update tab parent:', error);
        }
    }, [initializer, refreshRootNode, keyword, rootNode, chrome.tabs]);

    const onTabDragOut = useCallback(async (draggedTabId, shiftPressed) => {
        try {
            const draggedNode = findNodeByTabId(rootNode, draggedTabId);
            if (!draggedNode) return;

            let tabIdsToMove = [draggedTabId];
            if (shiftPressed) {
                tabIdsToMove = getSubtreeTabIds(draggedNode);
            }

            const tabParentMap = await initializer.getTabParentMap();
            const draggedParentId = tabParentMap[draggedTabId] || null;

            if (!shiftPressed && draggedNode.children && draggedNode.children.length > 0) {
                for (const child of draggedNode.children) {
                    if (child.tab) {
                        await initializer.updateTabParent(child.tab.id, draggedParentId);
                    }
                }
            }

            await initializer.updateTabParent(draggedTabId, null);
            await chrome.tabs.ungroup(tabIdsToMove);
            await chrome.tabs.move(tabIdsToMove, { index: -1 });

            refreshRootNode(keyword);
        } catch (error) {
            console.error('Failed to handle tab drag out:', error);
        }
    }, [rootNode, initializer, refreshRootNode, keyword, chrome.tabs]);

    const onNewGroup = useCallback(async (tabId, node) => {
        try {
            let tabIds = [tabId];
            if (node) {
                tabIds = getSubtreeTabIds(node);
            }
            await chrome.tabs.group({ tabIds });
            refreshRootNode(keyword);
        } catch (error) {
            console.error('Failed to create new group:', error);
        }
    }, [chrome.tabs, refreshRootNode, keyword]);

    const onUngroup = useCallback(async (groupId) => {
        try {
            if (groupId !== undefined && groupId !== -1) {
                const tabs = await chrome.tabs.query({ groupId });
                const tabIds = tabs.map(t => t.id);
                if (tabIds.length > 0) {
                    await chrome.tabs.ungroup(tabIds);
                    refreshRootNode(keyword);
                }
            }
        } catch (error) {
            console.error('Failed to ungroup:', error);
        }
    }, [chrome.tabs, refreshRootNode, keyword]);

    const onCloseGroupTabs = useCallback(async (groupId) => {
        try {
            if (groupId !== undefined && groupId !== -1) {
                const tabs = await chrome.tabs.query({ groupId });
                const tabIds = tabs.map(t => t.id);
                if (tabIds.length > 0) {
                    await chrome.tabs.remove(tabIds);
                    refreshRootNode(keyword);
                }
            }
        } catch (error) {
            console.error('Failed to close group tabs:', error);
        }
    }, [chrome.tabs, refreshRootNode, keyword]);

    const handleSearchChange = useCallback((e) => {
        const normalizedKeyword = e.target.value.replace(/\\/g, '\\\\');
        setKeyword(normalizedKeyword);
        refreshRootNode(normalizedKeyword);
    }, [setKeyword, refreshRootNode]);

    const onTabItemSelected = useCallback((rect) => {
        const container = containerRef.current;
        if (!container) return;

        const containerRect = container.getBoundingClientRect();
        if (rect.bottom > containerRect.bottom) {
            container.scrollTop += rect.bottom - containerRect.bottom;
        } else if (rect.top < containerRect.top) {
            container.scrollTop -= containerRect.top - rect.top;
        }
    }, [containerRef]);

    return {
        searchByGoogle,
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
    };
};

export default useTabActions;
