import { useRef, useEffect, useState, memo, useCallback, useMemo } from 'react';
import { useDrag, useDrop } from 'react-dnd';
import { getEmptyImage } from 'react-dnd-html5-backend';
import { Dropdown } from 'antd';
import {
    FolderOutlined,
    StarFilled,
    LoadingOutlined,
    SearchOutlined,
    CloseOutlined,
    TagOutlined,
    CheckOutlined,
    PushpinOutlined,
    WarningOutlined,
    QuestionOutlined,
    StopOutlined,
    EditOutlined
} from '@ant-design/icons';
import HighlightLabel from './HighlightLabel';
import { DragItemTypes } from '../util/DragDropConstants';
import { t } from '../util/i18n';

let globalShiftPressed = false;
if (typeof window !== 'undefined') {
    window.addEventListener('keydown', (e) => {
        if (e.key === 'Shift') globalShiftPressed = true;
    });
    window.addEventListener('keyup', (e) => {
        if (e.key === 'Shift') globalShiftPressed = false;
    });
    window.addEventListener('blur', () => {
        globalShiftPressed = false;
    });
}

/**
 * Collapse indicator badge - shows children count when collapsed
 */
const CollapsedBadge = memo(({ count }) => {
    if (!count) return null;
    return (
        <span className="collapsed-badge">
            +{count}
        </span>
    );
});

CollapsedBadge.displayName = 'CollapsedBadge';

/**
 * Tab item icon component
 */
const TabItemIcon = memo(({ tab }) => {
    if (tab.status === 'loading') {
        return <LoadingOutlined className="front-icon" />;
    }

    if (tab.favIconUrl) {
        return <img src={tab.favIconUrl} alt="" />;
    }

    if (tab.isBookmark) {
        return <StarFilled className="front-icon" style={{ color: '#FFC107' }} />;
    }

    if (tab.isGoogleSearch) {
        return <SearchOutlined className="front-icon" />;
    }

    return <FolderOutlined className="front-icon" />;
});

TabItemIcon.displayName = 'TabItemIcon';

/**
 * Tab title component with keyword highlighting
 */
const TabItemTitle = memo(({ tab, keyword }) => {
    const className = 'title' + (tab.active ? ' active' : '');

    if (!tab.title) {
        return <HighlightLabel className={className}>loading...</HighlightLabel>;
    }

    if (tab.isGoogleSearch) {
        return <span className="searchItem">{tab.title}</span>;
    }

    return (
        <HighlightLabel className={className} keyword={keyword}>
            {tab.title}
        </HighlightLabel>
    );
});

TabItemTitle.displayName = 'TabItemTitle';

/**
 * Tab URL component with keyword highlighting
 */
const TabItemUrl = memo(({ tab, keyword }) => {
    const className = 'url' + (tab.active ? ' active' : '');
    return (
        <HighlightLabel className={className} keyword={keyword}>
            {tab.url || '\u00A0'}
        </HighlightLabel>
    );
});

TabItemUrl.displayName = 'TabItemUrl';

/**
 * Tab control buttons (close sub-tabs)
 */
const TabItemControl = memo(({ show, onClosedButtonClick }) => {
    if (!show) return null;

    return (
        <div className="closeTabControl">
            <span className="closeTabTip">
                <span className="kbd">Alt</span> + <span className="kbd">w</span> {t('closeSubTabs')}
            </span>
            <span className="closeTabButton">
                <span className="kbd closeTabBtn" onClick={onClosedButtonClick}>
                    {t('closeSubTabs')}
                </span>
            </span>
        </div>
    );
});

TabItemControl.displayName = 'TabItemControl';

/**
 * Mark definitions: icon + color for left bar and favicon badge
 */
const MARK_OPTIONS = [
    { key: 'check',    icon: CheckOutlined,    color: '#4caf50', label: 'markDone' },
    { key: 'pin',      icon: PushpinOutlined,  color: '#e91e63', label: 'markPin' },
    { key: 'close',    icon: CloseOutlined,    color: '#f44336', label: 'markReject' },
    { key: 'warning',  icon: WarningOutlined,  color: '#ff9800', label: 'markWIP' },
    { key: 'question', icon: QuestionOutlined, color: '#9c27b0', label: 'markQuestion' },
];

const MARK_MAP = Object.fromEntries(MARK_OPTIONS.map(m => [m.key, m]));

/**
 * Favicon badge - small colored dot with icon overlay on bottom-right of favicon
 */
const FaviconBadge = memo(({ markKey }) => {
    const mark = MARK_MAP[markKey];
    if (!mark) return null;
    const Icon = mark.icon;
    return (
        <span className="favicon-badge" style={{ backgroundColor: mark.color }}>
            <Icon style={{ fontSize: 9, color: '#fff' }} />
        </span>
    );
});
FaviconBadge.displayName = 'FaviconBadge';

/**
 * Close button for sidepanel hover
 */
const SidepanelCloseBtn = memo(({ tabId, onCloseTab }) => {
    const handleClose = useCallback((e) => {
        e.stopPropagation();
        onCloseTab(tabId);
    }, [onCloseTab, tabId]);

    return (
        <span className="sp-action-btn sp-close-btn" onClick={handleClose}>
            <CloseOutlined />
        </span>
    );
});
SidepanelCloseBtn.displayName = 'SidepanelCloseBtn';

/**
 * Mark button for sidepanel hover - with click popup picker
 */
const SidepanelMarkBtn = memo(({ tabId, markKey, onMarkTab }) => {
    const [open, setOpen] = useState(false);
    const popupRef = useRef(null);
    const btnRef = useRef(null);

    const handleSelectMark = useCallback((key) => {
        onMarkTab(tabId, key);
        setOpen(false);
    }, [onMarkTab, tabId]);

    const handleClearMark = useCallback((e) => {
        e?.stopPropagation?.();
        onMarkTab(tabId, null);
        setOpen(false);
    }, [onMarkTab, tabId]);

    const handleToggle = useCallback((e) => {
        e.stopPropagation();
        setOpen(prev => !prev);
    }, []);

    // Close on outside click
    useEffect(() => {
        if (!open) return;
        const handleClickOutside = (e) => {
            if (popupRef.current && !popupRef.current.contains(e.target) &&
                btnRef.current && !btnRef.current.contains(e.target)) {
                setOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, [open]);

    return (
        <>
            <span ref={btnRef} className="sp-action-btn sp-mark-btn" onClick={handleToggle}>
                <TagOutlined />
            </span>
            {open && (
                <div ref={popupRef} className="mark-popup" onClick={e => e.stopPropagation()}>
                    <div className="mark-icon-row">
                        <span
                            className={`mark-icon-option mark-clear-btn${!markKey ? ' active' : ''}`}
                            onClick={handleClearMark}
                            title={t('markClear')}
                        >
                            <StopOutlined />
                        </span>
                        {MARK_OPTIONS.map(opt => {
                            const Icon = opt.icon;
                            return (
                                <span
                                    key={opt.key}
                                    className={`mark-icon-option${markKey === opt.key ? ' active' : ''}`}
                                    style={{ color: opt.color }}
                                    onClick={() => handleSelectMark(opt.key)}
                                    title={t(opt.label)}
                                >
                                    <Icon />
                                </span>
                            );
                        })}
                    </div>
                </div>
            )}
        </>
    );
});
SidepanelMarkBtn.displayName = 'SidepanelMarkBtn';

/**
 * Note button for sidepanel hover - click to show inline input for tab annotation
 */
const SidepanelNoteBtn = memo(({ tabId, noteText, onUpdateNote }) => {
    const [open, setOpen] = useState(false);
    const [draft, setDraft] = useState(noteText || '');
    const inputRef = useRef(null);
    const popupRef = useRef(null);
    const btnRef = useRef(null);

    const handleToggle = useCallback((e) => {
        e.stopPropagation();
        e.preventDefault();
        setOpen(prev => {
            if (!prev) setDraft(noteText || '');
            return !prev;
        });
    }, [noteText]);

    const handleConfirm = useCallback(() => {
        onUpdateNote(tabId, draft.trim() || null);
        setOpen(false);
    }, [onUpdateNote, tabId, draft]);

    const handleKeyDown = useCallback((e) => {
        e.stopPropagation(); // Prevent search bar from capturing keys
        if (e.key === 'Enter') {
            handleConfirm();
        } else if (e.key === 'Escape') {
            setOpen(false);
        }
    }, [handleConfirm]);

    // Stop ALL keyboard/input event propagation to isolate from search bar
    const stopProp = useCallback((e) => e.stopPropagation(), []);

    useEffect(() => {
        if (open && inputRef.current) {
            // Use setTimeout to ensure focus happens after React render cycle
            setTimeout(() => {
                if (inputRef.current) {
                    inputRef.current.focus();
                    inputRef.current.select();
                }
            }, 0);
        }
    }, [open]);

    // Close on outside click
    useEffect(() => {
        if (!open) return;
        const handleClickOutside = (e) => {
            if (popupRef.current && !popupRef.current.contains(e.target) &&
                btnRef.current && !btnRef.current.contains(e.target)) {
                handleConfirm();
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, [open, handleConfirm]);

    return (
        <>
            <span ref={btnRef} className={`sp-action-btn sp-note-btn${noteText ? ' has-note' : ''}`} onClick={handleToggle}>
                <EditOutlined />
            </span>
            {open && (
                <div ref={popupRef} className="note-popup"
                     onClick={stopProp} onMouseDown={stopProp}>
                    <input
                        ref={inputRef}
                        className="note-input"
                        value={draft}
                        onChange={e => { e.stopPropagation(); setDraft(e.target.value); }}
                        onKeyDown={handleKeyDown}
                        onKeyUp={stopProp}
                        onKeyPress={stopProp}
                        onInput={stopProp}
                        onFocus={stopProp}
                        placeholder="Note..."
                        maxLength={30}
                    />
                </div>
            )}
        </>
    );
});
SidepanelNoteBtn.displayName = 'SidepanelNoteBtn';

/**
 * Vertical line for tree structure
 */
const TreeParentSideLine = memo(({ height }) => {
    const style = useMemo(() => ({
        minHeight: `${height}px`,
    }), [height]);

    return <div className="vertical-line" style={style} />;
});

TreeParentSideLine.displayName = 'TreeParentSideLine';

/**
 * Calculate total children count recursively
 */
const getAllChildrenCount = (node) => {
    if (!node?.children?.length) return 0;
    return node.children.reduce((count, child) => {
        return count + 1 + getAllChildrenCount(child);
    }, 0);
};

/**
 * Check if target is a descendant of the dragged node
 */
const isDescendant = (parentNode, targetId) => {
    if (!parentNode?.children) return false;
    for (const child of parentNode.children) {
        if (child.tab?.id === targetId) return true;
        if (isDescendant(child, targetId)) return true;
    }
    return false;
};

/**
 * Draggable and Droppable Tab Item Component
 */
export const DraggableTabItem = memo(({
    node,
    tab,
    keyword,
    selectedTabId,
    onContainerClick,
    onClosedButtonClick,
    onTabDrop,
    onTabItemSelected,
    isCollapsed,
    hasChildren,
    onToggleCollapse,
    isTopLevel = false,
    panelMode = 'popup',
    onCloseTab,
    onMarkTab,
    tabMarks,
    onTabDragOut,
    onNewGroup,
    onUngroup,
    onUpdateNote,
    tabNotes,
    children,
}) => {
    const selfRef = useRef(null);
    const containerRef = useRef(null);
    const [sideLineHeight, setSideLineHeight] = useState(0);
    const [dropPosition, setDropPosition] = useState(null); // 'before' | 'after' | 'inside' | null
    const dropPositionRef = useRef(null); // Ref to get latest value in drop callback
    const itemHeightRef = useRef(0);

    const canDragItem = !tab.isBookmark && !tab.isGoogleSearch && panelMode !== 'readonly';
    const showHoverActions = panelMode === 'sidepanel' || panelMode === 'wsPreview';

    // Calculate children count for drag preview (reuse for collapsed badge)
    const childrenCount = useMemo(() => getAllChildrenCount(node), [node]);

    // Keep latest tab title in a ref to avoid useDrag re-creation on every title update
    const titleRef = useRef(tab.title);
    titleRef.current = tab.title;

    // Drag source configuration - entire row is draggable
    const [{ isDragging }, drag, preview] = useDrag(() => ({
        type: DragItemTypes.TAB,
        item: () => ({ tabId: tab.id, node, title: titleRef.current, childrenCount }),
        collect: (monitor) => ({
            isDragging: monitor.isDragging(),
        }),
        canDrag: () => canDragItem,
        end: (item, monitor) => {
            if (!monitor.didDrop()) {
                onTabDragOut?.(item.tabId, globalShiftPressed);
            }
        },
    }), [tab.id, node, canDragItem, childrenCount, onTabDragOut]);

    // Hide default drag preview - we use custom DragPreviewLayer
    useEffect(() => {
        preview(getEmptyImage(), { captureDraggingState: true });
    }, [preview]);

    // Drop target configuration - entire row is droppable
    const [{ isOver, canDrop }, drop] = useDrop(() => ({
        accept: DragItemTypes.TAB,
        drop: (item, monitor) => {
            if (!monitor.didDrop() && item.tabId !== tab.id) {
                // Pass target tab object, IDs, drop position, and shift state
                onTabDrop?.(item.tabId, tab.id, tab, dropPositionRef.current, globalShiftPressed);
            }
        },
        hover: (item, monitor) => {
            if (!containerRef.current || item.tabId === tab.id) {
                setDropPosition(null);
                return;
            }
            
            // Get target element bounds
            const hoverBoundingRect = containerRef.current.getBoundingClientRect();
            // Get mouse position
            const clientOffset = monitor.getClientOffset();
            if (!clientOffset) {
                setDropPosition(null);
                return;
            }
            
            // Calculate relative Y position within target
            const hoverClientY = clientOffset.y - hoverBoundingRect.top;
            const hoverHeight = hoverBoundingRect.height;
            
            // Determine drop position based on mouse Y position
            let newPosition;
            if (hoverClientY < hoverHeight * 0.25) {
                // Top 25% - insert before (as sibling)
                newPosition = 'before';
            } else if (hoverClientY > hoverHeight * 0.75) {
                // Bottom 25% - insert after (as sibling)
                newPosition = 'after';
            } else {
                // Middle 50% - insert inside (as child)
                newPosition = 'inside';
            }
            setDropPosition(newPosition);
            dropPositionRef.current = newPosition; // Keep ref in sync for drop callback
        },
        canDrop: (item) => {
            if (item.tabId === tab.id) return false;
            if (tab.isBookmark || tab.isGoogleSearch) return false;
            return !isDescendant(item.node, tab.id);
        },
        collect: (monitor) => ({
            isOver: monitor.isOver({ shallow: true }),
            canDrop: monitor.canDrop(),
        }),
    }), [tab.id, node, onTabDrop]);

    // Reset drop position when not hovering
    useEffect(() => {
        if (!isOver) {
            setDropPosition(null);
        }
    }, [isOver]);

    // Combine drag and drop refs for the entire container
    const attachRef = useCallback((el) => {
        containerRef.current = el;
        if (canDragItem) {
            drag(el);
        }
        drop(el);
    }, [drag, drop, canDragItem]);

    // Calculate sidebar height
    const getSidelineHeight = useCallback(() => {
        if (!itemHeightRef.current || !node.children?.length) return 0;

        const directChildrenCount = node.children.length;
        const allChildrenCount = getAllChildrenCount(node);
        const lastBranchChildrenCount = 1 + getAllChildrenCount(node.children[directChildrenCount - 1]);
        const height = itemHeightRef.current;
        return (allChildrenCount - lastBranchChildrenCount) * height + height / 2;
    }, [node]);

    // Update sidebar height on mount and when children change
    useEffect(() => {
        if (selfRef.current) {
            itemHeightRef.current = selfRef.current.getBoundingClientRect().height;
            if (node.children?.length > 0) {
                setSideLineHeight(getSidelineHeight());
            }
        }
    }, [node.children, getSidelineHeight]);

    // Handle selection scrolling
    useEffect(() => {
        if (selectedTabId === tab.id && selfRef.current && onTabItemSelected) {
            onTabItemSelected(selfRef.current.getBoundingClientRect());
        }
    }, [selectedTabId, tab.id, onTabItemSelected]);

    const isSelected = selectedTabId === tab.id;

    // Build class names
    const markKey = tabMarks?.get(tab.id);
    const containerClass = useMemo(() => {
        const classes = ['container'];
        if (isSelected) classes.push('selected');
        if (isDragging) classes.push('dragging');
        if (isOver && canDrop && dropPosition) {
            classes.push(`drop-${dropPosition}`);
        }
        if (isOver && !canDrop) classes.push('drop-invalid');
        if (canDragItem) classes.push('draggable');
        if (markKey) classes.push('marked');
        return classes.join(' ');
    }, [isSelected, isDragging, isOver, canDrop, canDragItem, dropPosition, markKey]);

    const containerStyle = useMemo(() => {
        if (!markKey) return undefined;
        const mark = MARK_MAP[markKey];
        return mark ? { borderRightColor: mark.color } : undefined;
    }, [markKey]);

    const handleContainerClick = useCallback((e) => {
        // Prevent click when finishing drag
        if (e.defaultPrevented) return;
        onContainerClick?.(tab);
    }, [onContainerClick, tab]);

    const handleAuxClick = useCallback((e) => {
        if (e.button === 1) { // Middle click
            e.stopPropagation();
            e.preventDefault();
            onCloseTab?.(tab.id);
        }
    }, [onCloseTab, tab.id]);

    // Double click to toggle collapse
    const handleDoubleClick = useCallback((e) => {
        e.preventDefault();
        if (hasChildren) {
            onToggleCollapse?.(tab.id);
        }
    }, [hasChildren, onToggleCollapse, tab.id]);

    const handleCloseClick = useCallback((e) => {
        e.stopPropagation();
        onClosedButtonClick(node);
    }, [onClosedButtonClick, node]);

    const collapsedChildrenCount = isCollapsed && hasChildren ? childrenCount : 0;

    const isUngrouped = tab.groupId === undefined || tab.groupId === -1;
    
    const contextMenuItems = useMemo(() => {
        if (!isUngrouped || !onNewGroup || tab.isBookmark || tab.isGoogleSearch) return null;
        return [
            {
                key: 'new-group',
                label: t('newGroup') || '新建组',
            }
        ];
    }, [isUngrouped, onNewGroup, tab.isBookmark, tab.isGoogleSearch]);

    const handleContextMenuClick = useCallback(({ key, domEvent }) => {
        domEvent.stopPropagation();
        if (key === 'new-group') {
            onNewGroup(tab.id, node);
        }
    }, [onNewGroup, tab.id, node]);

    let content = (
        <div 
            className={containerClass} 
            style={containerStyle}
            ref={(el) => {
                selfRef.current = el;
                attachRef(el);
            }}
            onClick={handleContainerClick}
            onAuxClick={handleAuxClick}
            onDoubleClick={handleDoubleClick}
        >
            <div className="icon-container">
                <TabItemIcon tab={tab} />
                {isCollapsed && <CollapsedBadge count={collapsedChildrenCount} />}
                {markKey && <FaviconBadge markKey={markKey} />}
            </div>

            <TabItemControl
                show={!tab.isBookmark && panelMode !== 'sidepanel' && panelMode !== 'readonly' && panelMode !== 'wsPreview'}
                onClosedButtonClick={handleCloseClick}
            />

            <div className="content-container">
                <TabItemTitle tab={tab} keyword={keyword} />
                {tabNotes?.get(tab.id) && (
                    <span className="tab-note-text">{tabNotes.get(tab.id)}</span>
                )}
                <TabItemUrl tab={tab} keyword={keyword} />
            </div>

            {showHoverActions && !tab.isBookmark && onUpdateNote && (
                <SidepanelNoteBtn
                    tabId={tab.id}
                    noteText={tabNotes?.get(tab.id)}
                    onUpdateNote={onUpdateNote}
                />
            )}
            {showHoverActions && !tab.isBookmark && onMarkTab && (
                <SidepanelMarkBtn
                    tabId={tab.id}
                    markKey={tabMarks?.get(tab.id)}
                    onMarkTab={onMarkTab}
                />
            )}
            {showHoverActions && !tab.isBookmark && onCloseTab && (
                <SidepanelCloseBtn
                    tabId={tab.id}
                    onCloseTab={onCloseTab}
                />
            )}
        </div>
    );

    if (contextMenuItems) {
        content = (
            <Dropdown
                menu={{ items: contextMenuItems, onClick: handleContextMenuClick }}
                trigger={['contextMenu']}
            >
                {content}
            </Dropdown>
        );
    }

    return (
        <div className="fake-li" ref={preview}>
            {content}

            {children && (
                <div className="fake-ul treeParent">
                    <TreeParentSideLine height={sideLineHeight} />
                    {children}
                </div>
            )}
        </div>
    );
});

DraggableTabItem.displayName = 'DraggableTabItem';

/**
 * Search Item (non-draggable)
 */
export const SearchItem = memo(({
    node,
    tab,
    keyword,
    selectedTabId,
    onContainerClick,
    onTabItemSelected,
    children,
}) => {
    const selfRef = useRef(null);
    const [sideLineHeight] = useState(0);

    useEffect(() => {
        if (selectedTabId === tab.id && selfRef.current && onTabItemSelected) {
            onTabItemSelected(selfRef.current.getBoundingClientRect());
        }
    }, [selectedTabId, tab.id, onTabItemSelected]);

    const isSelected = selectedTabId === tab.id;

    const handleClick = useCallback(() => {
        onContainerClick(tab);
    }, [onContainerClick, tab]);

    return (
        <div className="fake-li">
            <div
                className={isSelected ? 'container selected' : 'container'}
                ref={selfRef}
            >
                <div className="icon-container" onClick={handleClick}>
                    <TabItemIcon tab={tab} />
                </div>
                <div className="content-container" onClick={handleClick}>
                    <TabItemTitle tab={tab} keyword={keyword} />
                </div>
            </div>

            {children && (
                <div className="fake-ul treeParent">
                    <TreeParentSideLine height={sideLineHeight} />
                    {children}
                </div>
            )}
        </div>
    );
});

SearchItem.displayName = 'SearchItem';

// Named exports for sub-components
export { TabItemIcon, TabItemTitle, TabItemUrl, TabItemControl };
