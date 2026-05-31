## Project Description

In day to day life of a person in any field of life who used to read and learn a lot, I becomes like an habit to read online articles, blogs, stories, etc. The reading requires note-making, marking important bookmarks, saving something for later, etc. Websites like medium does a really good work in that sense by providing highlighting options on their blogs which helps the reader in multiple ways. But rest of sites mostly lacks this. This extension that I am trying to make solves this issue and provides a handy solution to the online readers.

## UI & UX Elements and their Functionalities

### Loading the extension

The extension should load once the website is fully loaded.

#### Buttons Palette:

There will be a palette having a couple of **Buttons** that are critical to user experience and functioning of the extension.

- Should initially appear on the right most corner of the page.
- Buttons should be minimal size, svg icons would be perfect, and on hover should show in a tooltip what does click action will do.
- For a page on which the extension is already used, the browser should remember user preference for the button Palette placement.
- Button Palette should be draggable
- Button should adapt as per background color to enhance the visibility
- Buttons should have topmost visibility i.e. should be visible above any of the other page element. It should trump over everything.

#### Buttons:

1. **“Toggle” Button:** 
    1. There should be a toggle button provided to the user through which he/she can activate the usage of the extension on the given page.
    2. Once active, when the user selects a text on a website, the HIGHLIGHT Functionality becomes active.
    3. If active, should not trigger anything.
2. **“Listing” Button**: Along side Toggle Button, this button should reside. clicking which opens the SIDEBAR whose functionality and content we will discuss later on.

### Highlighting

Highlighting the text is one of the most critical part for the system. 

This means, whenever a user selects some text, it is considered as a “Text of Interest” and should be acted with required action. Here are the scenarios in which this comes into play:

1. **Highlight a new Text**
    1. Whenever user selects a new text, it should temporarily highlight the text and open the “Highlighter palette”.
2. **Finding and highlighting the saved selections**
    
    Whenever the user visits some website, if the page is already being worked upon by the user with this extension, there must be some saved highlights which the extension should highlight. Here is how this works:
    
    1. Find the exact match for the selection in the plain text for the page
        1. Single Occurrence: Simply Highlight with the designated color
        2. Multiple Occurrence: Highlight the first occurence
        3. Not Found: Somehow signal the sidebar about not found selections.
    2. Highlights can be of 2 types, (adjust the color as per the page theme — on dark-themed pages use brighter, high-contrast variants automatically)
        1. Just a Highlight: show with light yellow (bright golden on dark pages)
        2. Highlight with a Note: Highlight with info color (lighter blue on dark pages)
    3. On hover over the highlight, there should be “Unhighlight” & “Edit” buttons. The hover popup must remain stable and clickable — it should not vanish when moving the cursor from the highlight into the popup (implement with adequate delay and :hover tracking). For the highlight type, “buttons” and “Extra Part” is as follows:
        1. Just a highlight: show only “Unhighlight” and nothing extra
        2. Highlight with a Note: Show both  “Unhighlight” & “Edit” and taken note along 
        
        For Buttons + Extra Part, based on the proximity with the upper and bottom of the screen height, align it over the text of below the highlighted text. When above the text, the arrangement should be [(note, if any) above (Unhighlight) above Text], if below, the arrangement will be [(note, if any) below (Unhighlight) below Text].
        
3. **“Unhighlight” the Selection**
    
    When user clicks on **Unhighlight,** delete the selection simply and remove it from records and UI.
    
4. **“Editing” the Selection**
    
    This is only applicable in case of “Highlight with a Note”. On click the “Highlighter Palette” should open with current note pre-populated and the pallete should allow the update which will be discussed in the Highlighter Palette section
    

#### Highlighter Palette

This is the box that does the bookmark recording and other functionalities. It is triggered by the actions from “Highlighting” section.

**Visual design:** Dark pill-shaped card (dark background ~#2d2d2d, white text, rounded corners ~12px, strong shadow). Two rows:
  - Top row: “You highlighted” label in muted text + color palette dots on the right
  - Bottom row: plain text action buttons separated by a `|` divider — no icons, no button backgrounds

**Color Palette:**
Each highlight can have a custom color chosen from a fixed palette of 6 colors. The default colors (yellow for plain highlights, blue for note highlights) are included in the palette alongside 4 additional colors.

- Palette: Yellow · Blue · Green · Pink · Orange · Purple
- Default for “Highlight” action: Yellow
- Default for “Make Note” action: Yellow (user can switch to Blue or any other color before acting)
- Color dots appear as small circles (12px) to the right of the label text in:
  1. The highlighter palette (“You highlighted” row) — sets the color for the upcoming Highlight or Make Note action
  2. The note input box (“Add a note” / “Edit note” row) — for new notes, updates `currentColor`; for edit mode, immediately updates the mark color with no save click required
  3. The hover popup (“Highlighted” / “Highlighted note” row) — immediately updates the existing mark's color and persists it with no save click required
- The selected dot shows a white ring indicator
- Highlights without a stored color fall back to the CSS type-based defaults (yellow/blue), which adapt to dark/light page themes

Its functions are:

1. Highlight: Only highlighting the text
2. Highlight with note: Saving the notes along with highlighted text

When the text is highlighted, a box should open above/below the highlighted text based on the proximity with the upper and bottom of the screen height, having “Highlight” and “Make Note” buttons besides each other. Here is the functionality of button:

1. “Highlight“: Just highlight the text and do nothing,
2. “Make Note”: Open a box, above/below the highlighted text based on the proximity with the upper and bottom of the screen height, which will have a box and buttons. to (save or update) and cancel. When above the text, the arrangement should be [Button above TextBox above Text], if below, the arrangement will be [Button below TextBox below Text].
    1. Save button is for creating a new note highlight
    2. Update Button is for updating an older note.

### SideBar

Sidebar is the element of the extension which does the work of showing data to the user. It opens when the “Listing” button is clicked and closed when something outside the sidebar and is not on one of the element of the extension like highlighted Text(”Highlighting”), “Highlighter Palette”, etc. 

At the top, it should show extension name.

It consists of 2 sections which will be there on alternate tabs. The sections are as follows:

#### Current Page Section:

This shows some basic stats of the page like number of highlighted Texts and number of Notes Text at the top. Below that, there will be a list of texts & metadata in the order of their addition on the page. Here are the points that we should care about:

1. Each of the element should have a bit bold selected text trimmed with … after 100 character length and if present, the note against the text if of type “Note” added below the highlighted text, which is also trimmed with … after 180 character length.
2. “Just Highlighted” and “Note Highlighted” should have different color.
3. On clicking any of the box, the main page should get scrolled to the text location.
4. User can delete the highlighted text from the sidebar itself. Provide appropriate button for that.
5. It also has a search bar which searches across all the texts of current page
6. The section should also have a copy button which copies all the data onto clipboard in a standard format along with the title of the page and the link which can later be used for some use case like passing it to 

#### All Pages Section

This sections shows all number of pages being bookmarked using the extension. Here are the points that we should care about:

1. Each element box should show the title & link of the page and the number of highlights on the page.
2. Click on the page element should take to that particular page.
3. This also has a search bar which searches across the title of the pages.
4. The pages are sorted by the date of access and updates
5. Each element box should also have.a bin icon which can delete that page data from the extension clicking on which a popup should pop asking confirmation to delete.

#### NOT an MVP but should have:

There should be icon to login Google Drive & One Drive which user can login and sync data with. This will periodically sync the data and upload the underlying data to the drive which can be periodically check if updated and can be periodically downloaded from the remote storage. 


## Data Handling

Handling the data is the critical part. A unique **UserId** must be generated on first extension init in a browser and persisted indefinitely in `chrome.storage.local` and other browsers conunter part. This ID is stable for the lifetime of the browser profile and is intended for future analytics and cloud-sync identification. It must not be regenerated across page visits — only once per installation. A page can have an id though.

### Data handling for General Actions
#### First Page Load
- When the page is loaded, you should load the relevant data in-memory from localStorage.
- By relevant data I mean, notes & highlights data for the current Page and all Pages, respective links and metadata from the localStorage.

#### General Actions
- Each action should be done in-memory and should be kept in correct format. 

### Syncing Data
- Keep that data in-memory and sync the data with the localStorage periodically & asynchronously maybe in 30sec. Also, store the timestamp of last sync.
- If some action took place while syncing data, then don't merge, save the currentState into the storage and let the incoming action be taken care of in the next sync.

---

## Guidelines

- Design should be simple but aesthetic
- Project structure should be modular
- Constants should be preferred inplace of plain texts if required for properties/variables used at multiple places.
- Use javascript for this.
- Architecture should be decoupled and extendable
- Create a detailed documentation of the functionalities and implementation for each of the file. Create that in a different directory.
- The extension should be compatible with chromium i.e. Chrome, Edge, and non-chromium browser like firefox and directly installable
- I also want you to create a full detailed flow explanation i.e. how web extension events and flow is working for developer understanding.