import { useState, useEffect, useCallback, useRef } from 'react';
import TabTreeNode from '../util/TabTreeNode';

const MAX_SHOW_BOOKMARK_COUNT = 30;

/**
 * Custom hook for tab data management.
 * Manages rootNode, bookmarkRootNode, selectedTab, keyword state
 * and subscribes to Chrome tab events.
 */
const useTabData = (initializer, chrome) => {
    const [rootNode, setRootNode] = useState(() => new TabTreeNode());
    const [bookmarkRootNode, setBookmarkRootNode] = useState(() => new TabTreeNode());
    const [selectedTab, setSelectedTab] = useState({ id: -1 });
    const [keyword, setKeyword] = useState('');

    const getTopNBookmarks = useCallback((bookmarks, count) => {
        if (bookmarks.children.length > count) {
            const cloned = bookmarks.clone();
            cloned.children = cloned.children.slice(0, count);
            return cloned;
        }
        return bookmarks;
    }, []);

    const refreshRootNode = useCallback(async (searchKeyword = undefined) => {
        try {
            const newRootNode = await initializer.getTree(searchKeyword);
            const activeTab = await initializer.getActiveTab();
            const bookmarks = await initializer.getBookmarks(searchKeyword);
            const newBookmarkRootNode = getTopNBookmarks(bookmarks, MAX_SHOW_BOOKMARK_COUNT);

            setRootNode(newRootNode);
            setBookmarkRootNode(newBookmarkRootNode);
            setSelectedTab(searchKeyword ? { id: -1 } : activeTab);
        } catch (error) {
            console.error('Failed to refresh root node:', error);
        }
    }, [initializer, getTopNBookmarks]);

    // Debounced refresh for Chrome events: collapses rapid-fire events
    // into a single rebuild after data has settled.
    const refreshTimerRef = useRef(null);
    const keywordRef = useRef(keyword);
    keywordRef.current = keyword;

    const scheduleRefresh = useCallback(() => {
        if (refreshTimerRef.current) {
            clearTimeout(refreshTimerRef.current);
        }
        refreshTimerRef.current = setTimeout(() => {
            refreshRootNode(keywordRef.current);
            refreshTimerRef.current = null;
        }, 150);
    }, [refreshRootNode]);

    useEffect(() => {
        return () => {
            if (refreshTimerRef.current) {
                clearTimeout(refreshTimerRef.current);
            }
        };
    }, []);

    // Handle tab property updates (title, favicon, status) with in-place
    // immutable updates for smooth UI, no full tree rebuild needed.
    const onTabUpdate = useCallback((tabId, changeInfo) => {
        setRootNode((prev) => {
            // Separate active change (needs deactivate-old + activate-new logic)
            const hasActiveChange = changeInfo.active !== undefined;

            // Collect property updates into a single composite updater
            // to avoid redundant _findPath DFS per field
            const propertyUpdates = {};
            if (changeInfo.title) propertyUpdates.title = changeInfo.title;
            if (changeInfo.url) propertyUpdates.url = changeInfo.url;
            if (changeInfo.favIconUrl) propertyUpdates.favIconUrl = changeInfo.favIconUrl;
            if (changeInfo.status) propertyUpdates.status = changeInfo.status;

            let newNode = prev;
            if (Object.keys(propertyUpdates).length > 0) {
                newNode = newNode.updateByIdWithPath(tabId, (tab) => {
                    const u = propertyUpdates;
                    if (u.title !== undefined) tab.title = u.title;
                    if (u.url !== undefined) tab.url = u.url;
                    if (u.favIconUrl !== undefined) tab.favIconUrl = u.favIconUrl;
                    if (u.status !== undefined) tab.status = u.status;
                });
            }

            if (hasActiveChange) {
                newNode = newNode.updateActiveById(tabId, changeInfo.active);
            }
            return newNode;
        });
    }, []);

    // Subscribe to Chrome tab events
    useEffect(() => {
        chrome.tabs.onUpdated.addListener(onTabUpdate);
        chrome.tabs.onRemoved.addListener(scheduleRefresh);
        chrome.tabs.onCreated.addListener(scheduleRefresh);
        chrome.tabs.onActivated.addListener(scheduleRefresh);
        chrome.tabs.onMoved.addListener(scheduleRefresh);
        chrome.tabs.onAttached.addListener(scheduleRefresh);
        chrome.tabs.onDetached.addListener(scheduleRefresh);

        const onStorageChanged = (changes, areaName) => {
            if (areaName === 'session' && changes.tabParentMap) {
                scheduleRefresh();
            }
        };
        chrome.storage.onChanged.addListener(onStorageChanged);

        chrome.tabGroups?.onCreated?.addListener(scheduleRefresh);
        chrome.tabGroups?.onUpdated?.addListener(scheduleRefresh);
        chrome.tabGroups?.onRemoved?.addListener(scheduleRefresh);

        return () => {
            chrome.tabs.onUpdated.removeListener?.(onTabUpdate);
            chrome.tabs.onRemoved.removeListener?.(scheduleRefresh);
            chrome.tabs.onCreated.removeListener?.(scheduleRefresh);
            chrome.tabs.onActivated.removeListener?.(scheduleRefresh);
            chrome.tabs.onMoved.removeListener?.(scheduleRefresh);
            chrome.tabs.onAttached.removeListener?.(scheduleRefresh);
            chrome.tabs.onDetached.removeListener?.(scheduleRefresh);
            chrome.storage.onChanged.removeListener?.(onStorageChanged);
            chrome.tabGroups?.onCreated?.removeListener?.(scheduleRefresh);
            chrome.tabGroups?.onUpdated?.removeListener?.(scheduleRefresh);
            chrome.tabGroups?.onRemoved?.removeListener?.(scheduleRefresh);
        };
    }, [chrome.tabs, chrome.storage, chrome.tabGroups, onTabUpdate, scheduleRefresh]);

    return {
        rootNode,
        bookmarkRootNode,
        selectedTab,
        setSelectedTab,
        keyword,
        setKeyword,
        refreshRootNode,
    };
};

export default useTabData;
