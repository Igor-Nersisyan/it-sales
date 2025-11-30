# Design Guidelines: IT Sales Automation Dashboard

## Design Approach
**System Selected:** Fluent Design System with Linear-inspired refinements

**Rationale:** Enterprise productivity application requiring professional minimalism, clear information hierarchy, and efficient workflows. Fluent Design provides the structure and professionalism needed for business applications while maintaining accessibility and clarity.

## Core Design Elements

### A. Typography
- **Primary Font:** Inter or System UI fonts (-apple-system, BlinkMacSystemFont)
- **Hierarchy:**
  - Page titles: 32px / font-bold
  - Section headers: 24px / font-semibold
  - Subsection headers: 18px / font-medium
  - Body text: 15px / font-normal
  - Labels & metadata: 13px / font-medium
  - Button text: 14px / font-medium

### B. Layout System
**Spacing Primitives:** Tailwind units of 2, 4, 6, 8, 12, 16, 24
- Sidebar width: 240px (w-60)
- Main content max-width: 1200px with p-8 on desktop, p-4 on mobile
- Card padding: p-6
- Form field spacing: gap-6 between fields
- Section spacing: mb-12 between major sections

### C. Component Library

#### Navigation - Sidebar
- Fixed left sidebar, full height
- Logo/brand at top with p-6
- Navigation items with p-4 spacing, rounded-lg hover states
- Active state: subtle border-l-4 indicator
- Icon + text layout with gap-3
- Collapsible on mobile (hamburger menu)

#### Section 1: Call Quality Control
**Layout:** Single column, max-width container
- **Header:** Section title + brief description
- **Upload Zone:** 
  - Large dropzone area (min-h-48) with dashed border
  - Icon + "Drop audio/text file or click to browse" text
  - Supported formats display below
- **Analyze Button:** Full-width primary button, h-12
- **Results Display:**
  - Card-based checklist items with icon indicators
  - Each item: icon + label + status badge (OK/Нет)
  - Score card at bottom: large numerical display with /10 scale
  - Recommendation text in subtle card below score

#### Section 2: Proposal Generator
**Layout:** Two-column form on desktop, stack on mobile
- **Form Fields:**
  - Input groups with labels above fields
  - Text inputs with h-12, rounded borders
  - Textarea for "pain points" with min-h-32
  - All fields with proper focus states
- **Generate Button:** Prominent, right-aligned, h-12
- **Output Display:**
  - Document-style card with proper typography hierarchy
  - Sections for introduction, pricing justification, benefits
  - Download/copy functionality buttons at top-right

#### Section 3: Sales Scripts
**Layout:** Simple vertical flow
- **Dropdown/Radio Selection:** 
  - Card-based scenario selector with radio buttons
  - Each option as clickable card with p-4
- **Generate Button:** Centered below selection
- **Script Display:**
  - Numbered steps in ordered list format
  - Each step in distinct card with step number badge
  - Expandable sections for detailed dialogue examples
  - Copy button for each step

#### Section 4: Manager Trainer Chatbot
**Layout:** Full-height chat interface
- **Chat Container:**
  - Fixed header with session info and reset button
  - Scrollable message area with p-6
  - Fixed footer with input field
- **Message Bubbles:**
  - AI messages: left-aligned, max-w-2xl
  - User messages: right-aligned, max-w-2xl
  - Distinct visual treatment without color (opacity/border variations)
  - Avatar/icon indicators
  - Timestamp below each message
- **Input Area:**
  - Textarea with min-h-16, auto-expand
  - Send button integrated on right side
  - Character count indicator

### D. Shared Components

**Buttons:**
- Primary: h-12, px-6, rounded-lg, font-medium
- Secondary: same sizing, border variant
- Icon buttons: w-10 h-10, rounded-lg

**Cards:**
- Base: rounded-xl, border, p-6
- Hover state: subtle shadow elevation
- Grouped cards: gap-4 spacing

**Form Inputs:**
- Height: h-12 for text inputs
- Rounded: rounded-lg
- Full-width by default
- Label spacing: mb-2
- Helper text: mt-1, text-sm

**File Upload:**
- Dashed border, rounded-xl
- Hover state with pointer cursor
- Icon centered above text
- Accepted formats listed below

### E. Responsive Behavior
- **Desktop (1024px+):** Full sidebar visible, two-column forms
- **Tablet (768-1023px):** Collapsible sidebar, single-column forms
- **Mobile (<768px):** Hamburger menu, stacked layouts, reduced padding (p-4)

### F. Animations
**Minimal, purposeful only:**
- Sidebar collapse/expand: 200ms ease
- Button hover states: 150ms ease
- Message appearance in chat: fade-in 200ms
- No scroll-triggered animations
- No decorative animations

## Images
**No images required** for this enterprise dashboard application. Focus on clean typography, structured layouts, and functional clarity. Use icons from Heroicons for UI elements throughout.