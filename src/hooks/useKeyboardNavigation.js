import { useEffect, useCallback, useRef } from 'react';

/**
 * Custom hook for keyboard navigation and shortcuts.
 * Handles arrow keys, Enter, Alt+W, and search field focus.
 */
const useKeyboardNavigation = ({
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
}) => {
    const altKeyDownRef = useRef(false);

    const focusNextTabItem = useCallback(() => {
        const next = tabSequenceHelper.getNextTab();
        if (next) setSelectedTab(next);
    }, [tabSequenceHelper, setSelectedTab]);

    const focusPrevTabItem = useCallback(() => {
        const prev = tabSequenceHelper.getPreviousTab();
        if (prev) setSelectedTab(prev);
    }, [tabSequenceHelper, setSelectedTab]);

    const focusSearchField = useCallback(() => {
        if (groupEditingRef.current) return;
        searchFieldRef.current?.focus();
    }, [searchFieldRef, groupEditingRef]);

    useEffect(() => {
        const handleKeyDown = (e) => {
            if (e.key === 'ArrowDown') {
                e.preventDefault();
                focusNextTabItem();
            }

            if (e.key === 'ArrowUp') {
                e.preventDefault();
                focusPrevTabItem();
            }

            // Left arrow: collapse current node or go to parent
            if (e.key === 'ArrowLeft') {
                e.preventDefault();
                if (selectedTab.id !== -1) {
                    const node = tabSequenceHelper.getNodeByTabId(selectedTab.id, rootNode);
                    const hasChildren = node?.children?.length > 0;
                    const isCollapsed = collapsedTabs?.has(selectedTab.id);

                    if (hasChildren && !isCollapsed) {
                        onToggleCollapse?.(selectedTab.id);
                    } else {
                        const parentTab = tabSequenceHelper.getParentTab(selectedTab.id, rootNode);
                        if (parentTab) {
                            setSelectedTab(parentTab);
                        }
                    }
                }
                return;
            }

            // Right arrow: expand current node or go to first child
            if (e.key === 'ArrowRight') {
                e.preventDefault();
                if (selectedTab.id !== -1) {
                    const node = tabSequenceHelper.getNodeByTabId(selectedTab.id, rootNode);
                    const hasChildren = node?.children?.length > 0;
                    const isCollapsed = collapsedTabs?.has(selectedTab.id);

                    if (hasChildren && isCollapsed) {
                        onToggleCollapse?.(selectedTab.id);
                    } else if (hasChildren && !isCollapsed) {
                        const firstChild = node.children[0]?.tab;
                        if (firstChild) {
                            setSelectedTab(firstChild);
                        }
                    }
                }
                return;
            }

            if (e.key === 'Enter') {
                if (searchInputInComposition.current) {
                    searchInputInComposition.current = false;
                    return;
                }
                onContainerClick(selectedTab);
            }

            if (e.key === 'Alt') {
                altKeyDownRef.current = true;
                searchFieldRef.current?.blur();
                return;
            }

            // Alt + W to close all tabs
            if (altKeyDownRef.current && (e.key === 'w' || e.key === 'W' || e.key === '∑')) {
                if (selectedTab.id !== -1) {
                    const node = tabSequenceHelper.getNodeByTabId(selectedTab.id, rootNode);
                    onCloseAllTabs(node);
                }
                return;
            }

            focusSearchField();
        };

        const handleKeyUp = (e) => {
            if (e.key === 'Alt') {
                altKeyDownRef.current = false;
                focusSearchField();
            }
        };

        document.addEventListener('keydown', handleKeyDown);
        document.addEventListener('keyup', handleKeyUp);

        return () => {
            document.removeEventListener('keydown', handleKeyDown);
            document.removeEventListener('keyup', handleKeyUp);
        };
    }, [
        focusNextTabItem,
        focusPrevTabItem,
        focusSearchField,
        onContainerClick,
        onCloseAllTabs,
        rootNode,
        selectedTab,
        collapsedTabs,
        onToggleCollapse,
        setSelectedTab,
        tabSequenceHelper,
        searchFieldRef,
        searchInputInComposition,
    ]);

    return { focusSearchField };
};

export default useKeyboardNavigation;
