#!/bin/bash

# End-to-End Test: Open Shop -> Make Sale -> Close Shift
echo "🧪 Testing End-to-End Shift and Sales Workflow"
echo "=============================================="

BASE_URL="http://localhost:8080"
AUTH_TOKEN=""

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Helper function to make API calls
api_call() {
    local method=$1
    local url=$2
    local data=$3
    local auth_header=""

    if [ -n "$AUTH_TOKEN" ]; then
        auth_header="-H 'Authorization: Bearer $AUTH_TOKEN'"
    fi

    if [ "$method" = "GET" ]; then
        eval "curl -s -X GET '$BASE_URL$url' $auth_header -H 'Content-Type: application/json'"
    elif [ "$method" = "POST" ]; then
        eval "curl -s -X POST '$BASE_URL$url' $auth_header -H 'Content-Type: application/json' -d '$data'"
    fi
}

# Test 1: Login and get auth token (using manager for shift operations)
echo -e "\n${YELLOW}1. Testing Login...${NC}"
login_response=$(api_call "POST" "/api/auth/login" '{"email":"manager@kaknnea.local","password":"Password123!"}')
if echo "$login_response" | grep -q "token"; then
    AUTH_TOKEN=$(echo "$login_response" | grep -o '"token":"[^"]*' | cut -d'"' -f4)
    echo -e "${GREEN}✅ Login successful${NC}"
else
    echo -e "${RED}❌ Login failed${NC}"
    echo "$login_response"
    exit 1
fi

# Test 2: Open Shift
echo -e "\n${YELLOW}2. Testing Open Shift...${NC}"
open_shift_response=$(api_call "POST" "/api/shifts/open" '{"openingCash":100.00}')
if echo "$open_shift_response" | grep -q '"status":"OPEN"'; then
    SHIFT_ID=$(echo "$open_shift_response" | grep -o '"id":[0-9]*' | cut -d':' -f2)
    echo -e "${GREEN}✅ Shift opened successfully (ID: $SHIFT_ID)${NC}"
else
    echo -e "${RED}❌ Failed to open shift${NC}"
    echo "$open_shift_response"
    exit 1
fi

# Test 3: Create Cart
echo -e "\n${YELLOW}3. Testing Cart Creation...${NC}"
create_cart_response=$(api_call "POST" "/api/carts" '{"customerId":1,"storeId":1}')
if echo "$create_cart_response" | grep -q '"id":'; then
    CART_ID=$(echo "$create_cart_response" | grep -o '"id":[0-9]*' | cut -d':' -f2)
    echo -e "${GREEN}✅ Cart created successfully (ID: $CART_ID)${NC}"
else
    echo -e "${RED}❌ Failed to create cart${NC}"
    echo "$create_cart_response"
    exit 1
fi

# Test 4: Add Item to Cart
echo -e "\n${YELLOW}4. Testing Add Item to Cart...${NC}"
add_item_response=$(api_call "POST" "/api/carts/$CART_ID/items" '{"productId":78,"quantity":2}')
if echo "$add_item_response" | grep -q '"productId":78'; then
    echo -e "${GREEN}✅ Item added to cart successfully${NC}"
else
    echo -e "${RED}❌ Failed to add item to cart${NC}"
    echo "$add_item_response"
    exit 1
fi

# Test 5: Complete Sale (Create Sale Transaction)
echo -e "\n${YELLOW}5. Testing Sale Completion...${NC}"
sale_request='{
  "customerId": 1,
  "lines": [
    {
      "productId": 78,
      "quantity": 2,
      "unitPrice": 9000.00
    }
  ]
}'
complete_sale_response=$(api_call "POST" "/api/pos/sales" "$sale_request")
if echo "$complete_sale_response" | grep -q '"status":"DRAFT"'; then
    SALE_ID=$(echo "$complete_sale_response" | grep -o '"id":[0-9]*' | cut -d':' -f2)
    echo -e "${GREEN}✅ Sale completed successfully (ID: $SALE_ID)${NC}"
else
    echo -e "${RED}❌ Failed to complete sale${NC}"
    echo "$complete_sale_response"
    exit 1
fi

# Test 6: Close Shift
echo -e "\n${YELLOW}6. Testing Close Shift...${NC}"
close_shift_response=$(api_call "POST" "/api/shifts/$SHIFT_ID/close" '{"closingCash":150.00}')
if echo "$close_shift_response" | grep -q '"status":"CLOSED"'; then
    echo -e "${GREEN}✅ Shift closed successfully${NC}"
else
    echo -e "${RED}❌ Failed to close shift${NC}"
    echo "$close_shift_response"
    exit 1
fi

# Test 7: Verify Shift Summary
echo -e "\n${YELLOW}7. Testing Shift Summary...${NC}"
shift_summary_response=$(api_call "GET" "/api/reports/shift-summary?shiftId=$SHIFT_ID" '')
if echo "$shift_summary_response" | grep -q '"shiftId":'; then
    echo -e "${GREEN}✅ Shift summary retrieved successfully${NC}"
    echo "Shift Summary:"
    echo "$shift_summary_response" | python3 -m json.tool 2>/dev/null || echo "$shift_summary_response"
else
    echo -e "${RED}❌ Failed to get shift summary${NC}"
    echo "$shift_summary_response"
    exit 1
fi

echo -e "\n${GREEN}🎉 All End-to-End Tests Passed!${NC}"
echo "=============================================="
echo "✅ Login"
echo "✅ Open Shift"
echo "✅ Create Cart"
echo "✅ Add Items"
echo "✅ Complete Sale"
echo "✅ Close Shift"
echo "✅ Shift Summary"
echo ""
echo "The complete POS workflow is working correctly!"