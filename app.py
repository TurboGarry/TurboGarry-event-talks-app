import urllib.request
import xml.etree.ElementTree as ET
import html
import re
from flask import Flask, jsonify, render_template, request

app = Flask(__name__)

# Cache variables
cached_releases = None

def fetch_and_parse_feed():
    url = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"
    try:
        # Open URL and read XML with User-Agent header
        req = urllib.request.Request(
            url, 
            headers={'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'}
        )
        with urllib.request.urlopen(req, timeout=15) as response:
            xml_data = response.read()
            
        # Parse XML
        # Atom feed namespace
        namespaces = {'atom': 'http://www.w3.org/2005/Atom'}
        root = ET.fromstring(xml_data)
        
        releases = []
        
        # Get entries
        for entry in root.findall('atom:entry', namespaces):
            title_el = entry.find('atom:title', namespaces)
            date_str = title_el.text.strip() if title_el is not None else 'Unknown Date'
            
            updated_el = entry.find('atom:updated', namespaces)
            updated_str = updated_el.text.strip() if updated_el is not None else ''
            
            link_el = entry.find('atom:link', namespaces)
            link_href = link_el.attrib.get('href', '') if link_el is not None else ''
            
            content_el = entry.find('atom:content', namespaces)
            content_html = content_el.text if content_el is not None else ''
            
            # Use regex to split content by h3 tags (case insensitive, supporting attributes)
            # This splits the single day's updates into different category chunks.
            parts = re.split(r'</?h3[^>]*>', content_html, flags=re.IGNORECASE)
            
            # If parts has less than 2 elements, we might have standard content without h3
            if len(parts) < 2:
                # Treat entire content as one block
                plain_text = re.sub('<[^<]+?>', '', content_html)
                plain_text = html.unescape(plain_text)
                plain_text = re.sub(r'\s+', ' ', plain_text).strip()
                
                releases.append({
                    'id': f"{re.sub(r'[^a-zA-Z0-9]', '_', date_str)}_0",
                    'date': date_str,
                    'updated': updated_str,
                    'link': link_href,
                    'type': 'General',
                    'html': content_html.strip(),
                    'text': plain_text
                })
            else:
                # Iterate through pairs: odd index is tag content (type), even index is html description
                for i in range(1, len(parts), 2):
                    note_type = parts[i].strip()
                    note_html = parts[i+1].strip() if i+1 < len(parts) else ""
                    
                    # Clean up HTML description (e.g. remove leading/trailing tags or breakages)
                    if note_html.startswith('<p>') is False and note_html.startswith('\n') is False:
                        # Reconstruct if necessary, but strip works fine
                        pass
                        
                    # Remove HTML tags to create a clean text snippet for search and tweets
                    plain_text = re.sub(r'<[^>]+>', '', note_html)
                    plain_text = html.unescape(plain_text)
                    plain_text = re.sub(r'\s+', ' ', plain_text).strip()
                    
                    # Create a unique ID for each note card (helpful for anchor links/selection)
                    safe_date = re.sub(r'[^a-zA-Z0-9]', '_', date_str)
                    note_id = f"{safe_date}_{i}"
                    
                    releases.append({
                        'id': note_id,
                        'date': date_str,
                        'updated': updated_str,
                        'link': link_href,
                        'type': note_type,
                        'html': note_html,
                        'text': plain_text
                    })
                    
        return releases, None
    except Exception as e:
        return [], str(e)

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/releases')
def get_releases():
    global cached_releases
    force_refresh = request.args.get('refresh', 'false').lower() == 'true'
    
    if cached_releases is None or force_refresh:
        releases, error = fetch_and_parse_feed()
        if error:
            return jsonify({'success': False, 'error': error}), 500
        cached_releases = releases
        
    return jsonify({'success': True, 'releases': cached_releases})

if __name__ == '__main__':
    app.run(debug=True, host='127.0.0.1', port=5000)
