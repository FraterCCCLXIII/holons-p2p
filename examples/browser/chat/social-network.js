import { createHelia } from 'helia'
import { createOrbitDB } from '@orbitdb/core'
import { gossipsub } from "@chainsafe/libp2p-gossipsub"
import { identify } from "@libp2p/identify"
import { webRTC } from '@libp2p/webrtc'
import { circuitRelayTransport } from '@libp2p/circuit-relay-v2'
import { pubsubPeerDiscovery } from '@libp2p/pubsub-peer-discovery'
import { mplex } from '@libp2p/mplex'
import { noise } from '@libp2p/noise'

class P2PSocialNetwork {
    constructor() {
        this.orbitdb = null
        this.postsDb = null
        this.likesDb = null
        this.repliesDb = null
        this.profilesDb = null
        this.groupsDb = null
        this.groupMembershipsDb = null
        this.username = ''
        this.isConnected = false
        this.peers = new Map()
        this.currentGroupId = null // Track currently selected group
        this.loadFeedDebounceTimer = null // For debouncing feed loads
        
        this.initializeElements()
        this.setupEventListeners()
        this.generateRandomUsername()
        this.initializeP2P()
    }

    initializeElements() {
        this.statusElement = document.getElementById('status')
        this.feedElement = document.getElementById('feed')
        this.usernameInput = document.getElementById('username')
        this.postInput = document.getElementById('postInput')
        this.postButton = document.getElementById('postButton')
        this.userAvatar = document.getElementById('userAvatar')
        this.profileBtn = document.getElementById('profileBtn')
        this.groupsSidebar = document.getElementById('groupsSidebar')
        this.closeGroups = document.getElementById('closeGroups')
        this.createGroupBtn = document.getElementById('createGroupBtn')
        this.groupsList = document.getElementById('groupsList')
        this.postToGroup = document.getElementById('postToGroup')
        this.groupSelect = document.getElementById('groupSelect')
        this.allPostsTab = document.getElementById('allPostsTab')
        this.myGroupsTab = document.getElementById('myGroupsTab')
        this.homeNav = document.getElementById('homeNav')
        this.groupsNav = document.getElementById('groupsNav')
        this.profileNav = document.getElementById('profileNav')
        
        // Debug: Check if navigation elements exist
        console.log('Navigation elements found:', {
            homeNav: !!this.homeNav,
            groupsNav: !!this.groupsNav,
            profileNav: !!this.profileNav
        })
        
        // Page elements
        this.homePage = document.getElementById('homePage')
        this.groupsPage = document.getElementById('groupsPage')
        this.profilePage = document.getElementById('profilePage')
        
        // Debug: Check if all elements exist
        console.log('All elements found:', {
            statusElement: !!this.statusElement,
            feedElement: !!this.feedElement,
            usernameInput: !!this.usernameInput,
            postInput: !!this.postInput,
            postButton: !!this.postButton,
            userAvatar: !!this.userAvatar,
            profileBtn: !!this.profileBtn,
            groupsSidebar: !!this.groupsSidebar,
            closeGroups: !!this.closeGroups,
            createGroupBtn: !!this.createGroupBtn,
            groupsList: !!this.groupsList,
            postToGroup: !!this.postToGroup,
            groupSelect: !!this.groupSelect,
            allPostsTab: !!this.allPostsTab,
            myGroupsTab: !!this.myGroupsTab
        })
        
        // Groups page elements
        this.createGroupBtnPage = document.getElementById('createGroupBtnPage')
        this.groupsListPage = document.getElementById('groupsListPage')
        this.allGroupsList = document.getElementById('allGroupsList')
        
        // Profile page elements
        this.editProfileBtnPage = document.getElementById('editProfileBtnPage')
        this.profilePageAvatar = document.getElementById('profilePageAvatar')
        this.profilePageName = document.getElementById('profilePageName')
        this.profilePageHandle = document.getElementById('profilePageHandle')
        this.profilePageBio = document.getElementById('profilePageBio')
        this.profilePagePostCount = document.getElementById('profilePagePostCount')
        this.profilePageGroupCount = document.getElementById('profilePageGroupCount')
        this.profilePageJoinDate = document.getElementById('profilePageJoinDate')
        this.profilePageInterests = document.getElementById('profilePageInterests')
        this.profilePageInterestsTags = document.getElementById('profilePageInterestsTags')
        this.profilePagePosts = document.getElementById('profilePagePosts')
    }

    setupEventListeners() {
        console.log('Setting up event listeners...')
        
        if (this.postButton) {
            this.postButton.addEventListener('click', () => this.createPost(this.currentGroupId))
        }
        
        if (this.postInput) {
        this.postInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault()
                    this.createPost(this.currentGroupId)
            }
        })
        }
        
        if (this.usernameInput) {
        this.usernameInput.addEventListener('input', (e) => {
            this.username = e.target.value.trim()
            this.updateUserAvatar()
            this.updateUI()
        })
        }
        
        if (this.profileBtn) {
            this.profileBtn.addEventListener('click', () => {
                this.showProfileModal(this.username)
            })
        }
        
        // Groups event listeners
        if (this.closeGroups && this.groupsSidebar) {
            this.closeGroups.addEventListener('click', () => {
                this.groupsSidebar.classList.remove('open')
            })
        }
        
        if (this.createGroupBtn) {
            this.createGroupBtn.addEventListener('click', () => {
                this.showCreateGroupModal()
            })
        }
        
        if (this.groupSelect) {
            this.groupSelect.addEventListener('change', (e) => {
                this.currentGroupId = e.target.value || null
                this.loadFeed(this.currentGroupId)
            })
        }
        
        // Feed tab event listeners
        if (this.allPostsTab) {
            this.allPostsTab.addEventListener('click', () => {
                this.switchFeedTab('all')
            })
        }
        
        if (this.myGroupsTab) {
            this.myGroupsTab.addEventListener('click', () => {
                this.switchFeedTab('myGroups')
            })
        }
        
        // Navigation event listeners
        console.log('Setting up navigation event listeners...')
        
        if (this.homeNav) {
            this.homeNav.addEventListener('click', () => {
                console.log('Home nav clicked')
                this.switchNavigation('home')
            })
        } else {
            console.error('homeNav element not found!')
        }
        
        if (this.groupsNav) {
            this.groupsNav.addEventListener('click', () => {
                console.log('Groups nav clicked')
                this.switchNavigation('groups')
            })
        } else {
            console.error('groupsNav element not found!')
        }
        
        if (this.profileNav) {
            this.profileNav.addEventListener('click', () => {
                console.log('Profile nav clicked')
                this.switchNavigation('profile')
            })
        } else {
            console.error('profileNav element not found!')
        }
        
        // Groups page event listeners
        if (this.createGroupBtnPage) {
            this.createGroupBtnPage.addEventListener('click', () => {
                this.showCreateGroupModal()
            })
        }
        
        // Profile page event listeners
        if (this.editProfileBtnPage) {
            this.editProfileBtnPage.addEventListener('click', () => {
                this.showEditProfileModal()
            })
        }
    }

    generateRandomUsername() {
        const adjectives = ['Cool', 'Smart', 'Bright', 'Swift', 'Bold', 'Sharp', 'Quick', 'Wise', 'Calm', 'Wild', 'Free', 'Pure', 'True', 'Kind', 'Brave']
        const nouns = ['User', 'Poster', 'Creator', 'Writer', 'Speaker', 'Voice', 'Mind', 'Soul', 'Heart', 'Spirit', 'Dream', 'Hope', 'Star', 'Moon', 'Sun']
        
        const randomAdjective = adjectives[Math.floor(Math.random() * adjectives.length)]
        const randomNoun = nouns[Math.floor(Math.random() * nouns.length)]
        const randomNumber = Math.floor(Math.random() * 999) + 1
        
        this.username = `${randomAdjective}${randomNoun}${randomNumber}`
        this.usernameInput.value = this.username
        this.updateUserAvatar()
        this.updateUI()
    }

    async initializeP2P() {
        try {
            this.updateStatus('Creating P2P node...', 'disconnected')
            
            // Create IPFS node with P2P capabilities
            const ipfs = await createHelia({
                libp2p: {
                    addresses: {
                        listen: [
                            '/webrtc',
                            '/p2p-circuit'
                        ]
                    },
                    transports: [
                        webRTC(),
                        circuitRelayTransport()
                    ],
                    connectionEncryption: [noise()],
                    streamMuxers: [mplex()],
                    peerDiscovery: [
                        pubsubPeerDiscovery({
                            interval: 10000, // Publish multiaddrs every 10 seconds
                            topics: ['p2p-social-discovery'] // Discovery topic
                        })
                    ],
                    services: {
                        pubsub: gossipsub({
                            allowPublishToZeroTopicPeers: true,
                            doPX: true
                        }),
                        identify: identify()
                    }
                }
            })
            
            this.updateStatus('Creating OrbitDB instance...', 'disconnected')
            
            // Create OrbitDB instance
            this.orbitdb = await createOrbitDB({ 
                ipfs,
                directory: './orbitdb'
            })
            
            this.updateStatus('Opening databases...', 'disconnected')
            
            // Open multiple databases for different content types
            this.postsDb = await this.orbitdb.open('p2p-social-posts', { 
                type: 'events',
                sync: true,
                create: true,
                replicate: true
            })
            
            this.likesDb = await this.orbitdb.open('p2p-social-likes', { 
                type: 'events',
                sync: true,
                create: true,
                replicate: true
            })
            
            this.repliesDb = await this.orbitdb.open('p2p-social-replies', { 
                type: 'events',
                sync: true,
                create: true,
                replicate: true
            })
            
            this.profilesDb = await this.orbitdb.open('p2p-social-profiles', { 
                type: 'events',
                sync: true,
                create: true,
                replicate: true
            })
            
            this.groupsDb = await this.orbitdb.open('p2p-social-groups', { 
                type: 'events',
                sync: true,
                create: true,
                replicate: true
            })
            
            this.groupMembershipsDb = await this.orbitdb.open('p2p-social-group-memberships', { 
                type: 'events',
                sync: true,
                create: true,
                replicate: true
            })
            
            this.updateStatus('Setting up listeners...', 'disconnected')
            
            // Set up event listeners
            this.setupDatabaseListeners()
            this.setupPeerListeners(ipfs)
            this.setupPeerDiscovery(ipfs)
            
            this.updateStatus(`Connected to P2P network (${this.peers.size} peers)`, 'connected')
            this.isConnected = true
            
            // Load existing content
            await this.loadFeed()
            await this.loadGroupsUI()
            
            // Set home page as active by default
            this.homePage.classList.add('active')
            
            this.updateUI()
            
        } catch (error) {
            console.error('Error initializing P2P:', error)
            this.showError('Failed to initialize P2P: ' + error.message)
            this.updateStatus('P2P connection failed', 'disconnected')
        }
    }

    setupDatabaseListeners() {
        // Listen for new posts
        this.postsDb.events.on('update', async (entry) => {
            console.log('📝 New post received:', entry)
            await this.loadFeed()
        })

        // Listen for new likes
        this.likesDb.events.on('update', async (entry) => {
            console.log('❤️ New like received:', entry)
            await this.updateLikes()
        })

        // Listen for new replies
        this.repliesDb.events.on('update', async (entry) => {
            console.log('💬 New reply received:', entry)
            await this.loadFeed()
        })
    }

    setupPeerListeners(ipfs) {
        // Listen for peer connections
        ipfs.libp2p.addEventListener('peer:connect', (event) => {
            const peerId = event.detail.toString()
            this.peers.set(peerId, {
                id: peerId,
                connectedAt: Date.now()
            })
            console.log('🤝 Peer connected:', peerId)
            console.log('👥 Total peers:', this.peers.size)
            this.updateStatus(`Connected to P2P network (${this.peers.size} peers)`, 'connected')
        })

        ipfs.libp2p.addEventListener('peer:disconnect', (event) => {
            const peerId = event.detail.toString()
            this.peers.delete(peerId)
            console.log('👋 Peer disconnected:', peerId)
            console.log('👥 Total peers:', this.peers.size)
            this.updateStatus(`Connected to P2P network (${this.peers.size} peers)`, 'connected')
        })
    }

    setupPeerDiscovery(ipfs) {
        // Listen for peer discovery events
        ipfs.libp2p.addEventListener('peer:discovery', async (event) => {
            const peerId = event.detail.id.toString()
            const multiaddrs = event.detail.multiaddrs
            
            console.log('🔍 Discovered new peer:', peerId)
            console.log('📍 Peer addresses:', multiaddrs.map(addr => addr.toString()))
            
            try {
                // Try to connect to the discovered peer
                await ipfs.libp2p.dial(multiaddrs)
                console.log('✅ Successfully connected to discovered peer:', peerId)
            } catch (error) {
                console.log('❌ Failed to connect to discovered peer:', peerId, error.message)
            }
        })
    }

    async loadFeed(filterGroupId = null, feedType = 'all') {
        try {
            // Show loading state
            this.feedElement.innerHTML = '<div class="loading">Loading posts...</div>'

            // Get all posts
            const allPosts = await this.postsDb.all()
            console.log('📜 Loaded posts:', allPosts.length)
            
            // Filter posts based on feed type and group
            let posts = allPosts
            
            if (feedType === 'myGroups') {
                // Filter to only show posts from user's groups
                const userGroups = await this.getUserGroups()
                const userGroupIds = userGroups.map(g => {
                    const gData = g.value || g.payload || g
                    return gData.id
                })
                
                posts = allPosts.filter(post => {
                    const postData = post.value || post.payload || post
                    return !postData.groupId || userGroupIds.includes(postData.groupId)
                })
                console.log('📜 Filtered posts for my groups:', posts.length)
            } else if (filterGroupId) {
                // Filter posts by specific group
                posts = allPosts.filter(post => {
                    const postData = post.value || post.payload || post
                    return postData.groupId === filterGroupId
                })
                console.log('📜 Filtered posts for group:', posts.length)
            }
            
            // Get all likes
            const likes = await this.likesDb.all()
            console.log('❤️ Loaded likes:', likes.length)
            
            // Get all replies
            const replies = await this.repliesDb.all()
            console.log('💬 Loaded replies:', replies.length)
            
            // Sort posts by timestamp (newest first)
            posts.sort((a, b) => {
                const timeA = a.timestamp || 0
                const timeB = b.timestamp || 0
                return timeB - timeA
            })

            // Clear existing feed and display posts or empty state
            this.feedElement.innerHTML = ''
            
            if (posts.length === 0) {
                this.showEmptyFeedState(feedType, filterGroupId)
            } else {
            posts.forEach(post => {
                this.displayPost(post, likes, replies)
            })
            }

        } catch (error) {
            console.error('Error loading feed:', error)
            this.feedElement.innerHTML = '<div class="error">Failed to load feed: ' + error.message + '</div>'
        }
    }

    displayPost(post, allLikes, allReplies) {
        const postData = post.value || post.payload || post
        const { id, author, content, timestamp } = postData

        if (!author || !content) {
            console.warn('Invalid post format:', post)
            return
        }

        // Count likes for this post
        const postLikes = allLikes.filter(like => {
            const likeData = like.value || like.payload || like
            return likeData.postId === id
        })

        // Get replies for this post
        const postReplies = allReplies.filter(reply => {
            const replyData = reply.value || reply.payload || reply
            return replyData.postId === id
        }).sort((a, b) => {
            const timeA = a.value?.timestamp || a.payload?.timestamp || a.timestamp || 0
            const timeB = b.value?.timestamp || b.payload?.timestamp || b.timestamp || 0
            return timeA - timeB // Oldest first for replies
        })

        // Check if current user liked this post
        const userLiked = postLikes.some(like => {
            const likeData = like.value || like.payload || like
            return likeData.author === this.username
        })

        // Create post element
        const postDiv = document.createElement('div')
        postDiv.className = 'post'
        postDiv.dataset.postId = id

        // Post header
        const headerDiv = document.createElement('div')
        headerDiv.className = 'post-header'

        const avatarDiv = document.createElement('div')
        avatarDiv.className = 'post-avatar'
        avatarDiv.textContent = author.charAt(0).toUpperCase()

        const authorDiv = document.createElement('div')
        authorDiv.className = 'post-author'
        authorDiv.innerHTML = `
            <div class="post-author-name clickable-username" data-username="${author}">${author}</div>
            <div class="post-author-handle">@${author.toLowerCase()}</div>
        `

        const timeDiv = document.createElement('div')
        timeDiv.className = 'post-time'
        timeDiv.textContent = this.formatTime(timestamp)

        headerDiv.appendChild(avatarDiv)
        headerDiv.appendChild(authorDiv)
        headerDiv.appendChild(timeDiv)

        // Post content
        const contentDiv = document.createElement('div')
        contentDiv.className = 'post-content'
        contentDiv.textContent = content

        // Post actions
        const actionsDiv = document.createElement('div')
        actionsDiv.className = 'post-actions'

        // Like button
        const likeButton = document.createElement('button')
        likeButton.className = `action-button like-button ${userLiked ? 'liked' : ''}`
        likeButton.innerHTML = `
            <span class="action-icon">${userLiked ? '❤️' : '🤍'}</span>
            <span class="action-count">${postLikes.length}</span>
        `
        likeButton.addEventListener('click', () => this.toggleLike(id, userLiked))

        // Reply button with expand/collapse functionality
        const replyButton = document.createElement('button')
        replyButton.className = 'action-button reply-button'
        replyButton.innerHTML = `
            <span class="action-icon">💬</span>
            <span class="action-count">${postReplies.length}</span>
        `
        replyButton.addEventListener('click', () => this.toggleReplies(id, postReplies))

        // Share button
        const shareButton = document.createElement('button')
        shareButton.className = 'action-button share-button'
        shareButton.innerHTML = `
            <span class="action-icon">📤</span>
            <span class="action-count">Share</span>
        `
        shareButton.addEventListener('click', () => this.sharePost(id))

        actionsDiv.appendChild(likeButton)
        actionsDiv.appendChild(replyButton)
        actionsDiv.appendChild(shareButton)

        // Assemble post
        postDiv.appendChild(headerDiv)
        postDiv.appendChild(contentDiv)
        postDiv.appendChild(actionsDiv)

        // Add replies container (initially hidden)
        const repliesContainer = document.createElement('div')
        repliesContainer.className = 'replies-container'
        repliesContainer.style.display = 'none'
        postDiv.appendChild(repliesContainer)

        // Add click handler for username
        const usernameElement = postDiv.querySelector('.clickable-username')
        usernameElement.addEventListener('click', () => {
            this.showProfileModal(author)
        })

        this.feedElement.appendChild(postDiv)
    }

    async createPost(groupId = null) {
        if (!this.isConnected || !this.postsDb) {
            this.showError('Not connected to P2P network')
            return
        }

        const postText = this.sanitizeInput(this.postInput.value)
        if (!postText) return

        if (!this.username) {
            this.showError('Please enter your name first')
            this.usernameInput.focus()
            return
        }

        try {
            const post = {
                id: `post_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
                content: postText,
                author: this.username,
                timestamp: Date.now(),
                groupId: groupId // Add group ID to post
            }

            // Validate post data
            if (!this.validatePostData(post)) {
                this.showError('Invalid post data. Please check your input.')
                return
            }

            console.log('📝 Creating post:', post)
            
            // Add post to database
            const hash = await this.postsDb.add(post)
            console.log('✅ Post added with hash:', hash)
            
            // Clear input
            this.postInput.value = ''
            
            // Debounced feed reload to prevent UI thrashing
            this.debounceFeedLoad(this.currentGroupId, 'all')
            
        } catch (error) {
            this.handleDatabaseError(error, 'create post')
        }
    }

    async toggleLike(postId, currentlyLiked) {
        if (!this.isConnected || !this.likesDb) {
            this.showError('Not connected to P2P network')
            return
        }

        try {
            if (currentlyLiked) {
                // Remove like
                const likes = await this.likesDb.all()
                const userLike = likes.find(like => {
                    const likeData = like.value || like.payload || like
                    return likeData.postId === postId && likeData.author === this.username
                })
                
                if (userLike) {
                    await this.likesDb.remove(userLike.hash)
                    console.log('💔 Like removed')
                }
            } else {
                // Add like
                const like = {
                    id: `like_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
                    postId: postId,
                    author: this.username,
                    timestamp: Date.now()
                }
                
                await this.likesDb.add(like)
                console.log('❤️ Like added')
            }
            
            // Update the feed to reflect changes
            await this.loadFeed()
            
        } catch (error) {
            console.error('Error toggling like:', error)
            this.showError('Failed to toggle like: ' + error.message)
        }
    }

    toggleReplies(postId, replies) {
        const postElement = document.querySelector(`[data-post-id="${postId}"]`)
        if (!postElement) return

        const repliesContainer = postElement.querySelector('.replies-container')
        if (!repliesContainer) return

        if (repliesContainer.style.display === 'none') {
            // Show replies
            this.displayReplies(repliesContainer, replies, postId)
            repliesContainer.style.display = 'block'
        } else {
            // Hide replies
            repliesContainer.style.display = 'none'
        }
    }

    displayReplies(container, replies, postId) {
        // Clear existing replies
        container.innerHTML = ''

        if (replies.length === 0) {
            container.innerHTML = '<div class="no-replies">No replies yet</div>'
            return
        }

        // Display each reply
        replies.forEach(reply => {
            const replyData = reply.value || reply.payload || reply
            const { id, author, content, timestamp } = replyData

            const replyDiv = document.createElement('div')
            replyDiv.className = 'reply'
            replyDiv.innerHTML = `
                <div class="reply-header">
                    <div class="reply-avatar">${author.charAt(0).toUpperCase()}</div>
                    <div class="reply-author">
                        <div class="reply-author-name">${author}</div>
                        <div class="reply-author-handle">@${author.toLowerCase()}</div>
                    </div>
                    <div class="reply-time">${this.formatTime(timestamp)}</div>
                </div>
                <div class="reply-content">${content}</div>
            `
            container.appendChild(replyDiv)
        })

        // Add reply form at the bottom
        const replyForm = document.createElement('div')
        replyForm.className = 'reply-form'
        replyForm.innerHTML = `
            <div class="reply-input-container">
                <textarea class="reply-input" placeholder="Write a reply..." rows="2"></textarea>
                <div class="reply-actions">
                    <button class="reply-cancel">Cancel</button>
                    <button class="reply-submit">Reply</button>
                </div>
            </div>
        `
        container.appendChild(replyForm)
            
            // Focus on reply input
            const replyInput = replyForm.querySelector('.reply-input')
            replyInput.focus()
            
            // Handle cancel
            replyForm.querySelector('.reply-cancel').addEventListener('click', () => {
                replyForm.remove()
            })
            
            // Handle submit
            replyForm.querySelector('.reply-submit').addEventListener('click', () => {
                this.submitReply(postId, replyInput.value.trim())
                replyForm.remove()
            })
            
            // Handle Enter key
            replyInput.addEventListener('keypress', (e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault()
                    this.submitReply(postId, replyInput.value.trim())
                    replyForm.remove()
                }
            })
    }

    async showReplyForm(postId) {
        // Find the post and toggle replies (which includes the reply form)
        const postElement = document.querySelector(`[data-post-id="${postId}"]`)
        if (!postElement) return

        const repliesContainer = postElement.querySelector('.replies-container')
        if (!repliesContainer) return

        // Get replies for this post
        const allReplies = await this.getAllReplies()
        const postReplies = allReplies.filter(reply => {
            const replyData = reply.value || reply.payload || reply
            return replyData.postId === postId
        })

        // Show replies (which includes the reply form)
        this.toggleReplies(postId, postReplies)
    }

    async getAllReplies() {
        // This is a helper method to get all replies from the database
        try {
            return this.repliesDb ? await this.repliesDb.all() : []
        } catch (error) {
            console.error('Error getting replies:', error)
            return []
        }
    }

    async submitReply(postId, replyText) {
        if (!replyText) return
        
        if (!this.isConnected || !this.repliesDb) {
            this.showError('Not connected to P2P network')
            return
        }

        try {
            const reply = {
                id: `reply_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
                postId: postId,
                content: replyText,
                author: this.username,
                timestamp: Date.now()
            }

            console.log('💬 Creating reply:', reply)
            
            // Add reply to database
            const hash = await this.repliesDb.add(reply)
            console.log('✅ Reply added with hash:', hash)
            
            // Reload feed to show new reply count
            await this.loadFeed()
            
        } catch (error) {
            console.error('Error creating reply:', error)
            this.showError('Failed to create reply: ' + error.message)
        }
    }

    sharePost(postId) {
        // Simple share functionality - copy post link to clipboard
        const shareUrl = `${window.location.origin}${window.location.pathname}#post=${postId}`
        
        if (navigator.clipboard) {
            navigator.clipboard.writeText(shareUrl).then(() => {
                this.showNotification('Post link copied to clipboard!')
            })
        } else {
            // Fallback for older browsers
            const textArea = document.createElement('textarea')
            textArea.value = shareUrl
            document.body.appendChild(textArea)
            textArea.select()
            document.execCommand('copy')
            document.body.removeChild(textArea)
            this.showNotification('Post link copied to clipboard!')
        }
    }

    async updateLikes() {
        // This would update like counts without reloading the entire feed
        // For now, we'll reload the feed
        await this.loadFeed()
    }

    formatTime(timestamp) {
        const now = Date.now()
        const diff = now - timestamp
        
        if (diff < 60000) return 'Just now'
        if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`
        if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`
        if (diff < 604800000) return `${Math.floor(diff / 86400000)}d ago`
        return new Date(timestamp).toLocaleDateString()
    }

    updateStatus(text, className = '') {
        this.statusElement.textContent = text
        this.statusElement.className = `status ${className}`
    }

    updateUserAvatar() {
        if (this.username && this.username.length > 0) {
            this.userAvatar.textContent = this.username.charAt(0).toUpperCase()
        }
    }

    showError(message) {
        console.error('Error:', message)
        this.showNotification(message, 'error')
    }

    async createOrUpdateProfile(profileData) {
        if (!this.isConnected || !this.profilesDb) {
            this.showError('Not connected to P2P network')
            return
        }

        try {
            const profile = {
                id: `profile_${this.username}`,
                username: this.username,
                bio: profileData.bio || '',
                avatarColor: profileData.avatarColor || '#1d9bf0',
                avatarEmoji: profileData.avatarEmoji || '',
                joinDate: profileData.joinDate || Date.now(),
                interests: profileData.interests || [],
                ...profileData
            }

            console.log('👤 Creating/updating profile:', profile)
            
            // Check if profile already exists
            const existingProfiles = await this.profilesDb.all()
            const existingProfile = existingProfiles.find(p => {
                const pData = p.value || p.payload || p
                return pData.username === this.username
            })

            if (existingProfile) {
                // Update existing profile
                await this.profilesDb.remove(existingProfile.hash)
            }

            // Add new profile
            const hash = await this.profilesDb.add(profile)
            console.log('✅ Profile saved with hash:', hash)
            
            // Save to localStorage for persistence
            localStorage.setItem('p2p-social-profile', JSON.stringify(profile))
            
            return profile
            
        } catch (error) {
            console.error('Error creating/updating profile:', error)
            this.showError('Failed to save profile: ' + error.message)
        }
    }

    async getProfile(username) {
        try {
            if (!this.profilesDb) return null
            
            const profiles = await this.profilesDb.all()
            const profile = profiles.find(p => {
                const pData = p.value || p.payload || p
                return pData.username === username
            })

            return profile ? (profile.value || profile.payload || profile) : null
        } catch (error) {
            console.error('Error getting profile:', error)
            return null
        }
    }

    async getCurrentUserProfile() {
        // First try to get from localStorage for immediate display
        const localProfile = localStorage.getItem('p2p-social-profile')
        if (localProfile) {
            try {
                return JSON.parse(localProfile)
            } catch (e) {
                console.warn('Invalid profile in localStorage')
            }
        }

        // Then try to get from database
        return await this.getProfile(this.username)
    }

    showProfileModal(username) {
        this.openProfileModal(username)
    }

    async openProfileModal(username) {
        const profile = await this.getProfile(username)
        const isOwnProfile = username === this.username

        const modal = document.createElement('div')
        modal.className = 'profile-modal'
        modal.innerHTML = `
            <div class="profile-modal-content">
                <div class="profile-modal-header">
                    <h2>${isOwnProfile ? 'Your Profile' : `${username}'s Profile`}</h2>
                    <button class="profile-modal-close">&times;</button>
                </div>
                <div class="profile-modal-body">
                    <div class="profile-avatar-large">
                        ${profile?.avatarEmoji || username.charAt(0).toUpperCase()}
                    </div>
                    <div class="profile-info">
                        <h3>${username}</h3>
                        <p class="profile-handle">@${username.toLowerCase()}</p>
                        <p class="profile-bio">${profile?.bio || 'No bio yet'}</p>
                        <div class="profile-stats">
                            <div class="stat">
                                <span class="stat-number">${profile?.postCount || 0}</span>
                                <span class="stat-label">Posts</span>
                            </div>
                            <div class="stat">
                                <span class="stat-number">${profile?.joinDate ? new Date(profile.joinDate).toLocaleDateString() : 'Unknown'}</span>
                                <span class="stat-label">Joined</span>
                            </div>
                        </div>
                        ${profile?.interests?.length > 0 ? `
                            <div class="profile-interests">
                                <h4>Interests</h4>
                                <div class="interests-tags">
                                    ${profile.interests.map(interest => `<span class="interest-tag">${interest}</span>`).join('')}
                                </div>
                            </div>
                        ` : ''}
                    </div>
                </div>
                <div class="profile-modal-footer">
                    ${isOwnProfile ? `
                        <button class="edit-profile-btn">Edit Profile</button>
                    ` : ''}
                    <button class="close-profile-btn">Close</button>
                </div>
            </div>
        `

        // Style the avatar with the profile color
        if (profile?.avatarColor) {
            const avatarElement = modal.querySelector('.profile-avatar-large')
            avatarElement.style.backgroundColor = profile.avatarColor
        }

        document.body.appendChild(modal)

        // Close modal handlers
        const closeModal = () => modal.remove()
        modal.querySelector('.profile-modal-close').addEventListener('click', closeModal)
        modal.querySelector('.close-profile-btn').addEventListener('click', closeModal)
        modal.addEventListener('click', (e) => {
            if (e.target === modal) closeModal()
        })

        // Edit profile handler
        if (isOwnProfile) {
            modal.querySelector('.edit-profile-btn').addEventListener('click', () => {
                closeModal()
                this.showEditProfileModal()
            })
        }
    }

    showEditProfileModal() {
        const modal = document.createElement('div')
        modal.className = 'profile-modal'
        modal.innerHTML = `
            <div class="profile-modal-content">
                <div class="profile-modal-header">
                    <h2>Edit Profile</h2>
                    <button class="profile-modal-close">&times;</button>
                </div>
                <div class="profile-modal-body">
                    <form class="profile-edit-form">
                        <div class="form-group">
                            <label>Bio</label>
                            <textarea id="profile-bio" placeholder="Tell us about yourself..." rows="3"></textarea>
                        </div>
                        <div class="form-group">
                            <label>Avatar Color</label>
                            <input type="color" id="profile-avatar-color" value="#1d9bf0">
                        </div>
                        <div class="form-group">
                            <label>Avatar Emoji (optional)</label>
                            <input type="text" id="profile-avatar-emoji" placeholder="😀" maxlength="2">
                        </div>
                        <div class="form-group">
                            <label>Interests (comma-separated)</label>
                            <input type="text" id="profile-interests" placeholder="technology, music, art">
                        </div>
                    </form>
                </div>
                <div class="profile-modal-footer">
                    <button class="save-profile-btn">Save Profile</button>
                    <button class="cancel-profile-btn">Cancel</button>
                </div>
            </div>
        `

        document.body.appendChild(modal)

        // Load current profile data
        this.loadProfileData(modal)

        // Close modal handlers
        const closeModal = () => modal.remove()
        modal.querySelector('.profile-modal-close').addEventListener('click', closeModal)
        modal.querySelector('.cancel-profile-btn').addEventListener('click', closeModal)
        modal.addEventListener('click', (e) => {
            if (e.target === modal) closeModal()
        })

        // Save profile handler
        modal.querySelector('.save-profile-btn').addEventListener('click', async () => {
            const bio = modal.querySelector('#profile-bio').value.trim()
            const avatarColor = modal.querySelector('#profile-avatar-color').value
            const avatarEmoji = modal.querySelector('#profile-avatar-emoji').value.trim()
            const interestsText = modal.querySelector('#profile-interests').value.trim()
            const interests = interestsText ? interestsText.split(',').map(i => i.trim()).filter(i => i) : []

            await this.createOrUpdateProfile({
                bio,
                avatarColor,
                avatarEmoji,
                interests
            })

            closeModal()
            this.showNotification('Profile updated!')
        })
    }

    // Group Management Methods
    async createGroup(groupData) {
        if (!this.isConnected || !this.groupsDb) {
            this.showError('Not connected to P2P network')
            return
        }

        try {
            const group = {
                id: `group_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
                name: groupData.name,
                description: groupData.description || '',
                creator: this.username,
                createdAt: Date.now(),
                memberCount: 1,
                isPublic: groupData.isPublic !== false // Default to public
            }

            console.log('👥 Creating group:', group)
            
            // Add group to database
            const hash = await this.groupsDb.add(group)
            console.log('✅ Group created with hash:', hash)
            
            // Add creator as member
            await this.joinGroup(group.id)
            
            return group
            
        } catch (error) {
            console.error('Error creating group:', error)
            this.showError('Failed to create group: ' + error.message)
        }
    }

    async joinGroup(groupId) {
        if (!this.isConnected || !this.groupMembershipsDb) {
            this.showError('Not connected to P2P network')
            return
        }

        try {
            const membership = {
                id: `membership_${this.username}_${groupId}`,
                groupId: groupId,
                username: this.username,
                joinedAt: Date.now(),
                role: 'member'
            }

            console.log('👥 Joining group:', membership)
            
            // Check if already a member
            const existingMemberships = await this.groupMembershipsDb.all()
            const existingMembership = existingMemberships.find(m => {
                const mData = m.value || m.payload || m
                return mData.groupId === groupId && mData.username === this.username
            })

            if (existingMembership) {
                this.showNotification('You are already a member of this group')
                return
            }

            // Add membership
            const hash = await this.groupMembershipsDb.add(membership)
            console.log('✅ Joined group with hash:', hash)
            
            // Update group member count
            await this.updateGroupMemberCount(groupId)
            
            this.showNotification('Joined group successfully!')
            
        } catch (error) {
            console.error('Error joining group:', error)
            this.showError('Failed to join group: ' + error.message)
        }
    }

    async leaveGroup(groupId) {
        if (!this.isConnected || !this.groupMembershipsDb) {
            this.showError('Not connected to P2P network')
            return
        }

        try {
            // Find membership to remove
            const memberships = await this.groupMembershipsDb.all()
            const membership = memberships.find(m => {
                const mData = m.value || m.payload || m
                return mData.groupId === groupId && mData.username === this.username
            })

            if (!membership) {
                this.showNotification('You are not a member of this group')
                return
            }

            // Remove membership
            await this.groupMembershipsDb.remove(membership.hash)
            console.log('✅ Left group')
            
            // Update group member count
            await this.updateGroupMemberCount(groupId)
            
            this.showNotification('Left group successfully!')
            
        } catch (error) {
            console.error('Error leaving group:', error)
            this.showError('Failed to leave group: ' + error.message)
        }
    }

    async updateGroupMemberCount(groupId) {
        try {
            const memberships = await this.groupMembershipsDb.all()
            const groupMemberships = memberships.filter(m => {
                const mData = m.value || m.payload || m
                return mData.groupId === groupId
            })

            const memberCount = groupMemberships.length

            // Update group with new member count
            const groups = await this.groupsDb.all()
            const group = groups.find(g => {
                const gData = g.value || g.payload || g
                return gData.id === groupId
            })

            if (group) {
                const groupData = group.value || group.payload || group
                const updatedGroup = { ...groupData, memberCount }
                
                // Remove old group entry
                await this.groupsDb.remove(group.hash)
                // Add updated group entry
                await this.groupsDb.add(updatedGroup)
            }
        } catch (error) {
            console.error('Error updating group member count:', error)
        }
    }

    async getAllGroups() {
        try {
            if (!this.groupsDb) return []
            return await this.groupsDb.all()
        } catch (error) {
            console.error('Error getting groups:', error)
            return []
        }
    }

    async getUserGroups() {
        try {
            if (!this.groupMembershipsDb) return []
            
            const memberships = await this.groupMembershipsDb.all()
            const userMemberships = memberships.filter(m => {
                const mData = m.value || m.payload || m
                return mData.username === this.username
            })

            const groups = await this.getAllGroups()
            const userGroups = []

            for (const membership of userMemberships) {
                const mData = membership.value || membership.payload || membership
                const group = groups.find(g => {
                    const gData = g.value || g.payload || g
                    return gData.id === mData.groupId
                })
                if (group) {
                    userGroups.push(group)
                }
            }

            return userGroups
        } catch (error) {
            console.error('Error getting user groups:', error)
            return []
        }
    }

    async isMemberOfGroup(groupId) {
        try {
            if (!this.groupMembershipsDb) return false
            
            const memberships = await this.groupMembershipsDb.all()
            return memberships.some(m => {
                const mData = m.value || m.payload || m
                return mData.groupId === groupId && mData.username === this.username
            })
        } catch (error) {
            console.error('Error checking group membership:', error)
            return false
        }
    }

    // Groups UI Methods
    async loadGroupsUI() {
        try {
            const userGroups = await this.getUserGroups()
            this.displayGroupsList(userGroups)
            this.updateGroupSelect(userGroups)
        } catch (error) {
            console.error('Error loading groups UI:', error)
            this.groupsList.innerHTML = '<div class="error">Failed to load groups</div>'
        }
    }

    displayGroupsList(groups) {
        this.groupsList.innerHTML = ''

        if (groups.length === 0) {
            this.groupsList.innerHTML = '<div class="no-groups">No groups joined yet</div>'
            return
        }

        groups.forEach(group => {
            const groupData = group.value || group.payload || group
            const groupDiv = document.createElement('div')
            groupDiv.className = `group-item ${this.currentGroupId === groupData.id ? 'active' : ''}`
            groupDiv.innerHTML = `
                <div class="group-name">${groupData.name}</div>
                <div class="group-description">${groupData.description || 'No description'}</div>
                <div class="group-meta">
                    <span>${groupData.memberCount || 0} members</span>
                    <span>${this.formatTime(groupData.createdAt)}</span>
                </div>
            `
            
            groupDiv.addEventListener('click', () => {
                this.selectGroup(groupData.id)
            })
            
            this.groupsList.appendChild(groupDiv)
        })
    }

    updateGroupSelect(groups) {
        this.groupSelect.innerHTML = '<option value="">Post to all groups</option>'
        
        groups.forEach(group => {
            const groupData = group.value || group.payload || group
            const option = document.createElement('option')
            option.value = groupData.id
            option.textContent = groupData.name
            this.groupSelect.appendChild(option)
        })
    }

    selectGroup(groupId) {
        this.currentGroupId = groupId
        this.loadFeed(groupId)
        
        // Update UI
        document.querySelectorAll('.group-item').forEach(item => {
            item.classList.remove('active')
        })
        
        if (groupId) {
            const selectedGroup = document.querySelector(`[data-group-id="${groupId}"]`)
            if (selectedGroup) {
                selectedGroup.classList.add('active')
            }
        }
        
        // Close sidebar on mobile
        this.groupsSidebar.classList.remove('open')
    }

    showCreateGroupModal() {
        const modal = document.createElement('div')
        modal.className = 'profile-modal'
        modal.innerHTML = `
            <div class="profile-modal-content">
                <div class="profile-modal-header">
                    <h2>Create Group</h2>
                    <button class="profile-modal-close">&times;</button>
                </div>
                <div class="profile-modal-body">
                    <form class="profile-edit-form">
                        <div class="form-group">
                            <label>Group Name</label>
                            <input type="text" id="group-name" placeholder="Enter group name" maxlength="50">
                        </div>
                        <div class="form-group">
                            <label>Description</label>
                            <textarea id="group-description" placeholder="Describe your group..." rows="3"></textarea>
                        </div>
                        <div class="form-group">
                            <label>
                                <input type="checkbox" id="group-public" checked>
                                Public group (anyone can join)
                            </label>
                        </div>
                    </form>
                </div>
                <div class="profile-modal-footer">
                    <button class="save-profile-btn" id="createGroupSubmit">Create Group</button>
                    <button class="cancel-profile-btn">Cancel</button>
                </div>
            </div>
        `

        document.body.appendChild(modal)

        // Close modal handlers
        const closeModal = () => modal.remove()
        modal.querySelector('.profile-modal-close').addEventListener('click', closeModal)
        modal.querySelector('.cancel-profile-btn').addEventListener('click', closeModal)
        modal.addEventListener('click', (e) => {
            if (e.target === modal) closeModal()
        })

        // Create group handler
        modal.querySelector('#createGroupSubmit').addEventListener('click', async () => {
            const name = modal.querySelector('#group-name').value.trim()
            const description = modal.querySelector('#group-description').value.trim()
            const isPublic = modal.querySelector('#group-public').checked

            if (!name) {
                this.showError('Please enter a group name')
                return
            }

            await this.createGroup({
                name,
                description,
                isPublic
            })

            closeModal()
            await this.loadGroupsUI()
            this.showNotification('Group created successfully!')
        })
    }

    switchFeedTab(feedType) {
        // Update tab appearance
        document.querySelectorAll('.feed-tab').forEach(tab => {
            tab.classList.remove('active')
        })
        
        if (feedType === 'all') {
            this.allPostsTab.classList.add('active')
            this.loadFeed(null, 'all')
        } else if (feedType === 'myGroups') {
            this.myGroupsTab.classList.add('active')
            this.loadFeed(null, 'myGroups')
        }
    }

    switchNavigation(section) {
        console.log('Switching navigation to:', section)
        
        // Update navigation appearance
        document.querySelectorAll('.nav-item').forEach(item => {
            item.classList.remove('active')
        })
        
        // Hide all pages
        document.querySelectorAll('.page').forEach(page => {
            page.classList.remove('active')
        })
        
        if (section === 'home') {
            this.homeNav.classList.add('active')
            this.homePage.classList.add('active')
            this.groupsSidebar.classList.remove('open')
            console.log('Switched to home page')
        } else if (section === 'groups') {
            this.groupsNav.classList.add('active')
            this.groupsPage.classList.add('active')
            console.log('Switched to groups page')
            this.loadGroupsPage()
        } else if (section === 'profile') {
            this.profileNav.classList.add('active')
            this.profilePage.classList.add('active')
            console.log('Switched to profile page')
            this.loadProfilePage()
        }
    }

    async loadGroupsPage() {
        try {
            console.log('Loading groups page...')
            
            // Wait for P2P initialization if not ready
            if (!this.isConnected || !this.groupsDb || !this.groupMembershipsDb) {
                console.log('Waiting for P2P initialization...')
                this.groupsListPage.innerHTML = '<div class="loading">Connecting to P2P network...</div>'
                this.allGroupsList.innerHTML = '<div class="loading">Connecting to P2P network...</div>'
                
                // Try again after a short delay
                setTimeout(() => this.loadGroupsPage(), 1000)
                return
            }
            
            // Load user's groups
            const userGroups = await this.getUserGroups()
            console.log('User groups:', userGroups)
            this.displayGroupsListPage(userGroups)
            
            // Load all groups for discovery
            const allGroups = await this.getAllGroups()
            console.log('All groups:', allGroups)
            this.displayAllGroupsList(allGroups)
        } catch (error) {
            console.error('Error loading groups page:', error)
            this.handleDatabaseError(error, 'loading groups page')
        }
    }

    displayGroupsListPage(groups) {
        if (!groups || groups.length === 0) {
            this.groupsListPage.innerHTML = `
                <div class="empty-state">
                    <svg class="empty-state-icon" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/>
                        <circle cx="9" cy="7" r="4"/>
                        <path d="m22 21-3-3m0 0a2 2 0 1 0-2.828-2.828A2 2 0 0 0 19 18Z"/>
                    </svg>
                    <div class="empty-state-title">No Groups Yet</div>
                    <div class="empty-state-description">You haven't joined any groups yet. Create one or discover existing groups below.</div>
                </div>
            `
            return
        }

        const groupsHtml = groups.map(group => `
            <div class="group-item-page">
                <div class="group-info">
                    <h4 class="group-name">${this.sanitizeInput(group.name)}</h4>
                    <p class="group-description">${this.sanitizeInput(group.description)}</p>
                    <div class="group-meta">
                        <span>${group.memberCount || 0} members</span>
                        <span>Created by ${this.sanitizeInput(group.creator)}</span>
                    </div>
                </div>
                <div class="group-actions">
                    <button class="leave-group-btn" onclick="socialNetwork.leaveGroup('${group.id}')">Leave</button>
                </div>
            </div>
        `).join('')

        this.groupsListPage.innerHTML = groupsHtml
    }

    async displayAllGroupsList(allGroups) {
        if (!allGroups || allGroups.length === 0) {
            this.allGroupsList.innerHTML = `
                <div class="empty-state">
                    <svg class="empty-state-icon" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <circle cx="11" cy="11" r="8"/>
                        <path d="m21 21-4.35-4.35"/>
                    </svg>
                    <div class="empty-state-title">No Groups Found</div>
                    <div class="empty-state-description">Be the first to create a group!</div>
                </div>
            `
            return
        }

        const groupsHtml = []
        for (const group of allGroups) {
            const isMember = await this.isMemberOfGroup(group.id)
            groupsHtml.push(`
                <div class="group-item-page">
                    <div class="group-info">
                        <h4 class="group-name">${this.sanitizeInput(group.name)}</h4>
                        <p class="group-description">${this.sanitizeInput(group.description)}</p>
                        <div class="group-meta">
                            <span>${group.memberCount || 0} members</span>
                            <span>Created by ${this.sanitizeInput(group.creator)}</span>
                        </div>
                    </div>
                    <div class="group-actions">
                        ${isMember ? 
                            `<button class="leave-group-btn" onclick="socialNetwork.leaveGroup('${group.id}')">Leave</button>` :
                            `<button class="join-group-btn" onclick="socialNetwork.joinGroup('${group.id}')">Join</button>`
                        }
                    </div>
                </div>
            `)
        }

        this.allGroupsList.innerHTML = groupsHtml.join('')
    }

    async loadProfilePage() {
        try {
            console.log('Loading profile page...')
            
            // Wait for P2P initialization if not ready
            if (!this.isConnected || !this.profilesDb) {
                console.log('Waiting for P2P initialization...')
                this.profilePageName.textContent = 'Loading...'
                this.profilePageBio.textContent = 'Connecting to P2P network...'
                
                // Try again after a short delay
                setTimeout(() => this.loadProfilePage(), 1000)
                return
            }
            
            const profile = await this.getCurrentUserProfile()
            console.log('Current user profile:', profile)
            if (profile) {
                this.displayProfilePage(profile)
            } else {
                console.log('No profile found, showing edit modal')
                this.showEditProfileModal()
            }
            
            // Load user's posts
            await this.loadUserPosts()
        } catch (error) {
            console.error('Error loading profile page:', error)
            this.handleDatabaseError(error, 'loading profile page')
        }
    }

    displayProfilePage(profile) {
        this.profilePageAvatar.textContent = profile.avatarEmoji || '👤'
        this.profilePageAvatar.style.backgroundColor = profile.avatarColor || '#1d9bf0'
        this.profilePageName.textContent = profile.username || 'Unknown User'
        this.profilePageHandle.textContent = `@${profile.username || 'unknown'}`
        this.profilePageBio.textContent = profile.bio || 'No bio yet'
        
        // Display interests if available
        if (profile.interests && profile.interests.length > 0) {
            this.profilePageInterests.style.display = 'block'
            this.profilePageInterestsTags.innerHTML = profile.interests.map(interest => 
                `<span class="interest-tag">${this.sanitizeInput(interest)}</span>`
            ).join('')
        } else {
            this.profilePageInterests.style.display = 'none'
        }
        
        // Update stats (these would need to be calculated from actual data)
        this.profilePagePostCount.textContent = '0' // TODO: Calculate from posts
        this.profilePageGroupCount.textContent = '0' // TODO: Calculate from groups
        this.profilePageJoinDate.textContent = profile.joinDate ? new Date(profile.joinDate).toLocaleDateString() : 'Unknown'
    }

    async loadUserPosts() {
        try {
            const allPosts = await this.postsDb.iterator({ limit: -1 }).collect()
            const userPosts = allPosts.filter(post => post.payload.value.author === this.username)
            
            if (userPosts.length === 0) {
                this.profilePagePosts.innerHTML = `
                    <div class="empty-state">
                        <svg class="empty-state-icon" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
                            <polyline points="14,2 14,8 20,8"/>
                            <line x1="16" y1="13" x2="8" y2="13"/>
                            <line x1="16" y1="17" x2="8" y2="17"/>
                            <polyline points="10,9 9,9 8,9"/>
                        </svg>
                        <div class="empty-state-title">No Posts Yet</div>
                        <div class="empty-state-description">Start sharing your thoughts!</div>
                    </div>
                `
                return
            }

            // Display user's posts (simplified version)
            const postsHtml = userPosts.slice(0, 10).map(post => {
                const postData = post.payload.value
                return `
                    <div class="post">
                        <div class="post-content">${this.sanitizeInput(postData.content)}</div>
                        <div class="post-meta">
                            <span class="post-time">${new Date(postData.timestamp).toLocaleString()}</span>
                        </div>
                    </div>
                `
            }).join('')

            this.profilePagePosts.innerHTML = postsHtml
        } catch (error) {
            this.handleDatabaseError(error, 'loading user posts')
        }
    }

    showEmptyFeedState(feedType, filterGroupId) {
        const emptyState = document.createElement('div')
        emptyState.className = 'empty-state'
        
        if (feedType === 'myGroups') {
            emptyState.innerHTML = `
                <svg class="empty-state-icon" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/>
                    <circle cx="9" cy="7" r="4"/>
                    <path d="m22 21-3-3m0 0a2 2 0 1 0-2.828-2.828A2 2 0 0 0 19 18Z"/>
                </svg>
                <div class="empty-state-title">No posts from your groups</div>
                <div class="empty-state-description">
                    You haven't joined any groups yet, or there are no posts in your groups.
                </div>
                <button class="empty-state-action" onclick="socialNetwork.switchNavigation('groups')">
                    Browse Groups
                </button>
            `
        } else if (filterGroupId) {
            emptyState.innerHTML = `
                <svg class="empty-state-icon" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
                    <polyline points="14,2 14,8 20,8"/>
                    <line x1="16" y1="13" x2="8" y2="13"/>
                    <line x1="16" y1="17" x2="8" y2="17"/>
                    <polyline points="10,9 9,9 8,9"/>
                </svg>
                <div class="empty-state-title">No posts in this group</div>
                <div class="empty-state-description">
                    Be the first to post in this group!
                </div>
            `
        } else {
            emptyState.innerHTML = `
                <svg class="empty-state-icon" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>
                </svg>
                <div class="empty-state-title">Welcome to P2P Social!</div>
                <div class="empty-state-description">
                    No posts yet. Be the first to share something with the community!
                </div>
            `
        }
        
        this.feedElement.appendChild(emptyState)
    }

    updateUI() {
        const canPost = this.isConnected && this.username.trim().length > 0
        
        if (this.postInput) {
            this.postInput.disabled = !canPost
        }
        
        if (this.postButton) {
            this.postButton.disabled = !canPost
        }
        
        if (this.profileBtn) {
            this.profileBtn.style.display = this.isConnected ? 'block' : 'none'
        }
        
        if (this.postToGroup) {
            this.postToGroup.style.display = this.isConnected ? 'block' : 'none'
        }
    }

    // Utility methods for bug fixes
    debounceFeedLoad(filterGroupId = null, feedType = 'all', delay = 300) {
        if (this.loadFeedDebounceTimer) {
            clearTimeout(this.loadFeedDebounceTimer)
        }
        
        this.loadFeedDebounceTimer = setTimeout(() => {
            this.loadFeed(filterGroupId, feedType)
        }, delay)
    }

    validatePostData(postData) {
        if (!postData) return false
        if (!postData.content || postData.content.trim().length === 0) return false
        if (!postData.author || postData.author.trim().length === 0) return false
        if (!postData.timestamp || typeof postData.timestamp !== 'number') return false
        if (postData.content.length > 500) return false // Max post length
        return true
    }

    validateProfileData(profileData) {
        if (!profileData) return false
        if (!profileData.username || profileData.username.trim().length === 0) return false
        if (profileData.username.length > 20) return false // Max username length
        if (profileData.bio && profileData.bio.length > 200) return false // Max bio length
        return true
    }

    validateGroupData(groupData) {
        if (!groupData) return false
        if (!groupData.name || groupData.name.trim().length === 0) return false
        if (groupData.name.length > 50) return false // Max group name length
        if (groupData.description && groupData.description.length > 300) return false // Max description length
        return true
    }

    sanitizeInput(input) {
        if (typeof input !== 'string') return ''
        return input.trim().substring(0, 1000) // Prevent extremely long inputs
    }

    handleDatabaseError(error, operation) {
        console.error(`Database error during ${operation}:`, error)
        this.showError(`Failed to ${operation}: ${error.message}`)
    }
}

// Initialize the P2P social network when the page loads
document.addEventListener('DOMContentLoaded', () => {
    new P2PSocialNetwork()
})
