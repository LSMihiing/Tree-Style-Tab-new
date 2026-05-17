/**
 * TabTreeNode - Represents a node in the tab tree
 */
class TabTreeNode {
    constructor(tab = undefined, children = [], parent = undefined) {
        this.tab = tab;
        this.children = children;
        this.parent = parent;
        this.isLeaf = true;
        this.groupInfo = null;
    }

    /**
     * Deep clone the node tree for immutable updates.
     * Used when the entire tree structure changes.
     * For single-property updates, prefer updateByIdWithPath (O(D) instead of O(N)).
     * @returns {TabTreeNode} A new copy of the node tree
     */
    clone() {
        const clonedTab = this.tab ? { ...this.tab } : undefined;
        const clonedNode = new TabTreeNode(clonedTab, [], undefined);
        clonedNode.children = this.children.map((child) => {
            const clonedChild = child.clone();
            clonedChild.parent = clonedNode;
            return clonedChild;
        });
        clonedNode.isLeaf = this.isLeaf;
        clonedNode.groupInfo = this.groupInfo ? { ...this.groupInfo } : null;
        return clonedNode;
    }

    /**
     * Shallow clone a single node (copies tab, groupInfo; reuses children references).
     * Caller must fix parent/children pointers as needed.
     */
    _shallowClone() {
        const clonedTab = this.tab ? { ...this.tab } : undefined;
        const clonedNode = new TabTreeNode(clonedTab, this.children, undefined);
        clonedNode.isLeaf = this.isLeaf;
        clonedNode.groupInfo = this.groupInfo ? { ...this.groupInfo } : null;
        return clonedNode;
    }

    /**
     * Builds the path from this node down to the target tabId, appending nodes
     * to the passed-in array. Returns true when found, false otherwise.
     */
    _buildPath(tabId, outPath) {
        outPath.push(this);
        if (this.tab !== undefined && this.tab.id === tabId) {
            return true;
        }
        for (const child of this.children) {
            if (child._buildPath(tabId, outPath)) {
                return true;
            }
        }
        outPath.pop();
        return false;
    }

    /**
     * Returns an array of node refs from root to target (inclusive), or null if not found.
     */
    _findPath(tabId) {
        const path = [];
        return this._buildPath(tabId, path) ? path : null;
    }

    /**
     * Immutable update using path copying — only clones nodes on the path
     * from root to the target, sharing all other subtree references.
     * O(D) clones where D = tree depth, instead of O(N) for full clone.
     *
     * @param {number} tabId - Target tab ID
     * @param {function} updater - Mutation function applied to the cloned target node's tab
     * @returns {TabTreeNode} New root with the update applied
     */
    updateByIdWithPath(tabId, updater) {
        const path = this._findPath(tabId);
        if (path === null) {
            // Target not found — return a shallow clone of root to preserve immutability contract
            const newRoot = this._shallowClone();
            newRoot.children = [...this.children];
            return newRoot;
        }

        // Clone path from bottom up, rewiring parent/children pointers
        const clonedNodes = [];
        for (let i = 0; i < path.length; i++) {
            clonedNodes.push(path[i]._shallowClone());
        }

        // Apply updater to the target (last in path)
        if (clonedNodes[clonedNodes.length - 1].tab) {
            updater(clonedNodes[clonedNodes.length - 1].tab);
        }

        // Rewire: for each cloned node, create a new children array
        // that replaces the old child on the path with the cloned one
        for (let i = 0; i < clonedNodes.length - 1; i++) {
            const oldChild = path[i + 1];
            const newChild = clonedNodes[i + 1];
            clonedNodes[i].children = path[i].children.map(c =>
                c === oldChild ? newChild : c
            );
            newChild.parent = clonedNodes[i];
        }

        // Fix parent reference for the target node's clone
        if (clonedNodes.length > 1) {
            clonedNodes[clonedNodes.length - 1].parent = clonedNodes[clonedNodes.length - 2];
        }

        // Children of the target node retain their original references (shared)
        // but their parent should point to the cloned target
        for (const child of clonedNodes[clonedNodes.length - 1].children) {
            child.parent = clonedNodes[clonedNodes.length - 1];
        }

        return clonedNodes[0];
    }

    isGroupNode() {
        return this.groupInfo !== null;
    }

    hasParent() {
        return this.parent !== undefined;
    }

    getParent() {
        return this.parent;
    }

    toString() {
        return this.tab === undefined ? 'ROOT' : this.tab.id;
    }

    getAllTabIds() {
        let tabIds = (this.tab && !this.groupInfo) ? [this.tab.id] : [];
        if (this.children.length > 0) {
            this.children.forEach((child) => {
                tabIds = tabIds.concat(child.getAllTabIds());
            });
        }
        return tabIds;
    }

    findChildById(tabId) {
        if (this.tab !== undefined && this.tab.id === tabId) {
            return this;
        }
        for (let i = 0; i < this.children.length; i++) {
            const found = this.children[i].findChildById(tabId);
            if (found !== null) {
                return found;
            }
        }
        return null;
    }

    isFolder() {
        return !this.isLeaf;
    }

    /**
     * Update title by tabId immutably (path copy optimization)
     */
    updateTitleById(tabId, title) {
        return this.updateByIdWithPath(tabId, tab => { tab.title = title; });
    }

    /**
     * Update favicon by tabId immutably (path copy optimization)
     */
    updateFavIconUrlById(tabId, favIconUrl) {
        return this.updateByIdWithPath(tabId, tab => { tab.favIconUrl = favIconUrl; });
    }

    /**
     * Update status by tabId immutably (path copy optimization)
     */
    updateStatusById(tabId, status) {
        return this.updateByIdWithPath(tabId, tab => { tab.status = status; });
    }

    /**
     * Update URL by tabId immutably (path copy optimization)
     */
    updateUrlById(tabId, url) {
        return this.updateByIdWithPath(tabId, tab => { tab.url = url; });
    }

    /**
     * Update active state by tabId immutably (path copy optimization).
     * When active is true, also deactivates the previously active tab.
     */
    updateActiveById(tabId, active) {
        if (!active) {
            return this.updateByIdWithPath(tabId, tab => { tab.active = false; });
        }

        // Find the currently active tab to deactivate it, then activate the target
        let activeTabId = null;
        const findActive = (node) => {
            if (node.tab && node.tab.active) {
                activeTabId = node.tab.id;
            }
            node.children.forEach(findActive);
        };
        findActive(this);

        // If the same tab is already active, no change needed
        if (activeTabId === tabId) {
            return this;
        }

        // Deactivate old active tab via path copy
        let newRoot = this;
        if (activeTabId !== null) {
            newRoot = newRoot.updateByIdWithPath(activeTabId, tab => { tab.active = false; });
        }
        // Activate target tab via path copy
        return newRoot.updateByIdWithPath(tabId, tab => { tab.active = true; });
    }
}

export default TabTreeNode;
